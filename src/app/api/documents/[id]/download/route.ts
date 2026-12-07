import { NextResponse } from "next/server";
import path from "path";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { readUploadedFile } from "@/lib/storage";

const SAFE_INLINE_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const doc = await prisma.complianceDocument.findUnique({
    where: { id },
    include: { student: true },
  });

  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }

  if (user.role === "STUDENT" && doc.student.userId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (user.role === "COORDINATOR" && doc.student.coordinatorId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const inline = searchParams.get("inline") === "1";
  const ext = path.extname(doc.fileName).toLowerCase();
  const canInline = inline && ext in SAFE_INLINE_TYPES;
  const contentType = canInline ? SAFE_INLINE_TYPES[ext] : "application/octet-stream";

  try {
    const fileBuffer = await readUploadedFile(doc.filePath);
    const safeFileName = doc.fileName.replace(/["\r\n]/g, "");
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
