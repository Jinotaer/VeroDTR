import { NextResponse } from "next/server";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isPastDue } from "@/lib/activities";
import { saveUploadedFile } from "@/lib/storage";

const ALLOWED_MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB per file
const MAX_FILES = 10;

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Only OJT students can turn in activities." }, { status: 403 });
  }

  const { id: activityId } = await context.params;
  const activity = await prisma.activity.findUnique({ where: { id: activityId } });
  if (!activity) {
    return NextResponse.json({ error: "Activity not found." }, { status: 404 });
  }

  // Enforce department & cohort scoping so students cannot submit to other departments' activities
  if (
    user.studentProfile.coordinatorId !== activity.createdById ||
    (activity.cohortId && user.studentProfile.cohortId !== activity.cohortId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (activity.status === "CLOSED") {
    return NextResponse.json(
      { error: "This activity is closed and no longer accepting submissions." },
      { status: 409 }
    );
  }

  const late = isPastDue(activity.dueDate);
  if (late && !activity.allowLateSubmissions) {
    return NextResponse.json(
      { error: "The due date has passed and late submissions are disabled for this activity." },
      { status: 409 }
    );
  }

  const existing = await prisma.narrativeReport.findFirst({
    where: { activityId, studentId: user.studentProfile.id },
  });

  if (existing?.status === "APPROVED") {
    return NextResponse.json(
      { error: "Your submission has already been graded and approved." },
      { status: 409 }
    );
  }

  try {
    const formData = await request.formData();
    const summary = String(formData.get("summary") || "").trim();

    const rawEntries = [
      ...formData.getAll("files"),
      ...formData.getAll("file"),
    ];
    const files = rawEntries.filter((f): f is File => f instanceof File && f.size > 0);

    if (files.length === 0) {
      return NextResponse.json(
        { error: "Please attach at least one file (PDF, DOC, DOCX, TXT, or image) to turn in." },
        { status: 400 }
      );
    }
    if (files.length > MAX_FILES) {
      return NextResponse.json(
        { error: `You can attach up to ${MAX_FILES} files per submission.` },
        { status: 400 }
      );
    }

    for (const f of files) {
      if (f.size === 0 || f.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `"${f.name}" exceeds the 10 MB file size limit.` },
          { status: 400 }
        );
      }
      const ext = path.extname(f.name).toLowerCase();
      if (!(ext in ALLOWED_MIME_BY_EXT)) {
        return NextResponse.json(
          { error: `Unsupported format for "${f.name}". Allowed: PDF, DOC, DOCX, TXT, PNG, JPG, WEBP.` },
          { status: 400 }
        );
      }
    }

    const savedAttachments: {
      fileName: string;
      filePath: string;
      fileSize: number;
      mimeType: string;
    }[] = [];

    for (const f of files) {
      const ext = path.extname(f.name).toLowerCase();
      const safeMimeType = ALLOWED_MIME_BY_EXT[ext] || "application/octet-stream";
      const storedName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
      const relativePath = `reports/${storedName}`;
      await saveUploadedFile(
        relativePath,
        Buffer.from(await f.arrayBuffer()),
        safeMimeType
      );
      savedAttachments.push({
        fileName: f.name,
        filePath: relativePath,
        fileSize: f.size,
        mimeType: safeMimeType,
      });
    }

    const primary = savedAttachments[0];

    const report = existing
      ? await prisma.narrativeReport.update({
          where: { id: existing.id },
          data: {
            fileName: primary.fileName,
            filePath: primary.filePath,
            fileSize: primary.fileSize,
            mimeType: primary.mimeType,
            summary: summary || existing.summary,
            status: "SUBMITTED",
            isLate: late,
            turnedInAt: new Date(),
            attachments: {
              deleteMany: {},
              create: savedAttachments,
            },
          },
          include: { attachments: { orderBy: { createdAt: "asc" } } },
        })
      : await prisma.narrativeReport.create({
          data: {
            studentId: user.studentProfile.id,
            activityId: activity.id,
            title: activity.title,
            reportType: activity.reportType,
            weekNumber: activity.weekNumber,
            fileName: primary.fileName,
            filePath: primary.filePath,
            fileSize: primary.fileSize,
            mimeType: primary.mimeType,
            summary: summary || null,
            status: "SUBMITTED",
            isLate: late,
            turnedInAt: new Date(),
            attachments: {
              create: savedAttachments,
            },
          },
          include: { attachments: { orderBy: { createdAt: "asc" } } },
        });

    const filesLabel =
      savedAttachments.length === 1
        ? primary.fileName
        : `${savedAttachments.length} files (${primary.fileName} + ${savedAttachments.length - 1} more)`;

    // Notify the activity creator (Coordinator)
    await prisma.notification.create({
      data: {
        userId: activity.createdById,
        type: "SUBMISSION_TURNED_IN",
        title: `${user.fullName} turned in ${activity.title}`,
        message: late
          ? `Turned in late (${filesLabel}). Click to review and grade.`
          : `Attached ${filesLabel}. Click to review and grade.`,
        link: `/coordinator/reports/${report.id}`,
      },
    });

    return NextResponse.json({ submission: report }, { status: 201 });
  } catch (err) {
    console.error("Activity turn-in error:", err);
    return NextResponse.json({ error: "Failed to turn in activity." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: activityId } = await context.params;
  const existing = await prisma.narrativeReport.findFirst({
    where: { activityId, studentId: user.studentProfile.id },
  });

  if (!existing) {
    return NextResponse.json({ error: "No submission found to unsubmit." }, { status: 404 });
  }

  if (existing.status === "APPROVED") {
    return NextResponse.json(
      { error: "Cannot unsubmit work that has already been graded and approved." },
      { status: 409 }
    );
  }

  await prisma.narrativeReport.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}
