import { NextResponse } from "next/server";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/storage";

const ALLOWED_TYPES = new Set(["MOA", "ENDORSEMENT", "RESUME", "MEDICAL", "CONSENT"]);
const ALLOWED_MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const where =
    user.role === "STUDENT" && user.studentProfile
      ? { studentId: user.studentProfile.id }
      : { student: { coordinatorId: user.id } };

  const documents = await prisma.complianceDocument.findMany({
    where,
    include: {
      student: { include: { user: { select: { fullName: true } } } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ documents });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Only OJT students can upload compliance documents." }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const docType = String(formData.get("docType") || "").toUpperCase();
    const file = formData.get("file");

    if (!ALLOWED_TYPES.has(docType)) {
      return NextResponse.json({ error: "Invalid document type." }, { status: 400 });
    }
    if (!(file instanceof File) || file.size === 0 || file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Please upload a valid file up to 10 MB." }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    const safeMimeType = ALLOWED_MIME_BY_EXT[ext];
    if (!safeMimeType) {
      return NextResponse.json({ error: "Allowed formats: PDF, DOC, DOCX, PNG, JPG." }, { status: 400 });
    }

    const storedName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
    await saveUploadedFile(
      `documents/${storedName}`,
      Buffer.from(await file.arrayBuffer()),
      safeMimeType
    );

    const doc = await prisma.complianceDocument.upsert({
      where: {
        studentId_docType: {
          studentId: user.studentProfile.id,
          docType,
        },
      },
      update: {
        fileName: file.name,
        filePath: `documents/${storedName}`,
        fileSize: file.size,
        mimeType: safeMimeType,
        status: "UPLOADED",
        remarks: null,
      },
      create: {
        studentId: user.studentProfile.id,
        docType,
        fileName: file.name,
        filePath: `documents/${storedName}`,
        fileSize: file.size,
        mimeType: safeMimeType,
        status: "UPLOADED",
      },
    });

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    console.error("Compliance upload error:", err);
    return NextResponse.json({ error: "Failed to upload document." }, { status: 500 });
  }
}
