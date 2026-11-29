import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { isPastDue } from "@/lib/activities";

const ALLOWED_EXTENSIONS = new Set([".pdf", ".doc", ".docx", ".txt"]);
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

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
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a file (PDF, DOC, DOCX, or TXT) to turn in." },
        { status: 400 }
      );
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File size must be up to 10 MB." }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { error: "Unsupported format. Allowed: PDF, DOC, DOCX, TXT." },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "uploads", "reports");
    await fs.mkdir(uploadDir, { recursive: true });
    const storedName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    await fs.writeFile(path.join(uploadDir, storedName), Buffer.from(await file.arrayBuffer()));

    const report = existing
      ? await prisma.narrativeReport.update({
          where: { id: existing.id },
          data: {
            fileName: file.name,
            filePath: `reports/${storedName}`,
            fileSize: file.size,
            mimeType: file.type || "application/octet-stream",
            summary: summary || existing.summary,
            status: "SUBMITTED",
            isLate: late,
            turnedInAt: new Date(),
          },
        })
      : await prisma.narrativeReport.create({
          data: {
            studentId: user.studentProfile.id,
            activityId: activity.id,
            title: activity.title,
            reportType: activity.reportType,
            weekNumber: activity.weekNumber,
            fileName: file.name,
            filePath: `reports/${storedName}`,
            fileSize: file.size,
            mimeType: file.type || "application/octet-stream",
            summary: summary || null,
            status: "SUBMITTED",
            isLate: late,
            turnedInAt: new Date(),
          },
        });

    // Notify the activity creator (Coordinator)
    await prisma.notification.create({
      data: {
        userId: activity.createdById,
        type: "SUBMISSION_TURNED_IN",
        title: `${user.fullName} turned in ${activity.title}`,
        message: late
          ? `Turned in late (${file.name}). Click to review and grade.`
          : `Attached ${file.name}. Click to review and grade.`,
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
