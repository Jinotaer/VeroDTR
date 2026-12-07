import { NextResponse } from "next/server";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { readUploadedFile } from "@/lib/storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const report = await prisma.narrativeReport.findUnique({
    where: { id },
    include: { student: true, attachments: true },
  });

  if (!report) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  if (user.role === "STUDENT" && report.student.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (user.role === "COORDINATOR" && report.student.coordinatorId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const inline = searchParams.get("inline") === "1";
  const attachmentId = searchParams.get("attachmentId");

  let targetFileName = report.fileName;
  let targetFilePath = report.filePath;
  let targetMimeType = report.mimeType;

  if (attachmentId) {
    const att = report.attachments.find((a) => a.id === attachmentId);
    if (!att) {
      return NextResponse.json({ error: "Attachment not found." }, { status: 404 });
    }
    targetFileName = att.fileName;
    targetFilePath = att.filePath;
    targetMimeType = att.mimeType;
  }

  const ext = path.extname(targetFileName).toLowerCase();
  const SAFE_INLINE_TYPES: Record<string, string> = {
    ".pdf": "application/pdf",
    ".txt": "text/plain; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
  };
  const DOWNLOAD_TYPES: Record<string, string> = {
    ...SAFE_INLINE_TYPES,
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  };
  const canInline = inline && ext in SAFE_INLINE_TYPES;
  const contentType = DOWNLOAD_TYPES[ext] || "application/octet-stream";

  try {
    const fileBuffer = await readUploadedFile(targetFilePath);
    const safeFileName = targetFileName.replace(/["\r\n]/g, "");
    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${canInline ? "inline" : "attachment"}; filename="${safeFileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
      },
    });
  } catch {
    return NextResponse.json({ error: "Uploaded file not found on server." }, { status: 404 });
  }
}
