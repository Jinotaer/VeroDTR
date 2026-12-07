import { NextResponse } from "next/server";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/storage";

const ALLOWED_MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain; charset=utf-8",
};
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const where =
    user.role === "STUDENT" && user.studentProfile
      ? { studentId: user.studentProfile.id }
      : { student: { coordinatorId: user.id } };

  const reports = await prisma.narrativeReport.findMany({
    where,
    include: {
      student: {
        include: {
          user: { select: { fullName: true, email: true } },
          company: { select: { name: true } },
        },
      },
      reviewedBy: { select: { fullName: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ reports });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Only OJT students can upload narrative reports." }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const title = String(formData.get("title") || "").trim();
    const reportType = String(formData.get("reportType") || "WEEKLY").toUpperCase();
    const weekNumberRaw = formData.get("weekNumber");
    const summary = String(formData.get("summary") || "").trim();
    const file = formData.get("file");

    if (!title) {
      return NextResponse.json({ error: "Report title is required." }, { status: 400 });
    }
    if (!["WEEKLY", "MIDTERM", "FINAL"].includes(reportType)) {
      return NextResponse.json({ error: "Invalid report type." }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a report file (PDF, DOC, DOCX, or TXT)." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File size must be between 1 byte and 10 MB." }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    const safeMimeType = ALLOWED_MIME_BY_EXT[ext];
    if (!safeMimeType) {
      return NextResponse.json(
        { error: "Unsupported file format. Allowed: PDF, DOC, DOCX, TXT." },
        { status: 400 }
      );
    }

    const storedName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());
    await saveUploadedFile(`reports/${storedName}`, bytes, safeMimeType);

    const weekNumber =
      weekNumberRaw && String(weekNumberRaw).trim() !== ""
        ? Number.parseInt(String(weekNumberRaw), 10)
        : null;

    const report = await prisma.narrativeReport.create({
      data: {
        studentId: user.studentProfile.id,
        title,
        reportType,
        weekNumber: Number.isNaN(weekNumber) ? null : weekNumber,
        fileName: file.name,
        filePath: `reports/${storedName}`,
        fileSize: file.size,
        mimeType: safeMimeType,
        summary: summary || null,
        status: "SUBMITTED",
      },
    });

    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error("Report upload error:", err);
    return NextResponse.json({ error: "Failed to upload narrative report." }, { status: 500 });
  }
}
