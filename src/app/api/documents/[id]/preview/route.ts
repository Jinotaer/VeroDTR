import { NextResponse } from "next/server";
import path from "path";
import JSZip from "jszip";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { readUploadedFile } from "@/lib/storage";

function extractDocxText(xml: string): string {
  const paragraphs = xml.split(/<\/w:p>/i);
  const lines: string[] = [];
  for (const p of paragraphs) {
    const matches = p.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi);
    if (!matches) continue;
    const line = matches
      .map((m) =>
        m
          .replace(/<w:t[^>]*>/i, "")
          .replace(/<\/w:t>/i, "")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'")
      )
      .join("")
      .trim();
    if (line) lines.push(line);
  }
  return lines.join("\n\n");
}

export async function GET(
  _request: Request,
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

  const ext = path.extname(doc.fileName).toLowerCase();
  const inlineUrl = `/api/documents/${doc.id}/download?inline=1`;

  try {
    if (ext === ".pdf") {
      return NextResponse.json({ kind: "pdf", url: inlineUrl, fileName: doc.fileName });
    }
    if (ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".webp") {
      return NextResponse.json({ kind: "image", url: inlineUrl, fileName: doc.fileName });
    }
    if (ext === ".docx") {
      const buf = await readUploadedFile(doc.filePath);
      const zip = await JSZip.loadAsync(buf);
      const docXmlFile = zip.file("word/document.xml");
      if (!docXmlFile) {
        return NextResponse.json({
          kind: "unsupported",
          fileName: doc.fileName,
          message: "Could not read document content. Please download the file to view it.",
        });
      }
      const xml = await docXmlFile.async("string");
      const text = extractDocxText(xml);
      return NextResponse.json({
        kind: "text",
        text: text || "(This document appears to contain only images or empty text.)",
        fileName: doc.fileName,
      });
    }
    return NextResponse.json({
      kind: "unsupported",
      fileName: doc.fileName,
      message: `Inline preview is not available for ${ext || "this"} files. Use Download to open locally.`,
    });
  } catch (err) {
    console.error("Compliance document preview error:", err);
    return NextResponse.json({
      kind: "unsupported",
      fileName: doc.fileName,
      message: "Unable to preview this file. Use Download to open it locally.",
    });
  }
}
