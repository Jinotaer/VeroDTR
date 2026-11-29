import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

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

  const uploadsRoot = path.resolve(process.cwd(), "uploads");
  const fullPath = path.resolve(uploadsRoot, targetFilePath);
  if (!fullPath.startsWith(uploadsRoot)) {
    return NextResponse.json({ error: "Invalid file path." }, { status: 400 });
  }

  const ext = path.extname(targetFileName).toLowerCase();
  const contentType =
    ext === ".pdf"
      ? "application/pdf"
      : ext === ".txt"
      ? "text/plain; charset=utf-8"
      : ext === ".png"
      ? "image/png"
      : ext === ".jpg" || ext === ".jpeg"
      ? "image/jpeg"
      : ext === ".webp"
      ? "image/webp"
      : targetMimeType || "application/octet-stream";

  try {
    const fileBuffer = await fs.readFile(fullPath);
    const safeFileName = targetFileName.replace(/"/g, "");
    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${safeFileName}"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Uploaded file not found on server." }, { status: 404 });
  }
}
