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
    include: { student: true },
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

  const uploadsRoot = path.resolve(process.cwd(), "uploads");
  const fullPath = path.resolve(uploadsRoot, report.filePath);
  if (!fullPath.startsWith(uploadsRoot)) {
    return NextResponse.json({ error: "Invalid file path." }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const inline = searchParams.get("inline") === "1";
  const ext = path.extname(report.fileName).toLowerCase();
  const contentType =
    ext === ".pdf"
      ? "application/pdf"
      : ext === ".txt"
      ? "text/plain; charset=utf-8"
      : report.mimeType || "application/octet-stream";

  try {
    const fileBuffer = await fs.readFile(fullPath);
    const safeFileName = report.fileName.replace(/"/g, "");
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
