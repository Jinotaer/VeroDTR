import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import JSZip from "jszip";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

function extractDocxText(xml: string): string {
  // Split by Word paragraphs (<w:p ...>...</w:p>) and extract text runs (<w:t ...>...</w:t>)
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

  const ext = path.extname(report.fileName).toLowerCase();

  try {
    if (ext === ".pdf") {
      return NextResponse.json({
        kind: "pdf",
        url: `/api/reports/${report.id}/download?inline=1`,
        fileName: report.fileName,
      });
    }

    if (ext === ".txt") {
      const text = await fs.readFile(fullPath, "utf8");
      return NextResponse.json({
        kind: "text",
        text,
        fileName: report.fileName,
      });
    }

    if (ext === ".docx") {
      const buf = await fs.readFile(fullPath);
      const zip = await JSZip.loadAsync(buf);
      const docXmlFile = zip.file("word/document.xml");
      if (!docXmlFile) {
        return NextResponse.json({
          kind: "unsupported",
          fileName: report.fileName,
          message: "Could not read document content. Please download the file to view it.",
        });
      }
      const xml = await docXmlFile.async("string");
      const text = extractDocxText(xml);
      return NextResponse.json({
        kind: "text",
        text: text || "(This document appears to contain only images or empty text.)",
        fileName: report.fileName,
      });
    }

    return NextResponse.json({
      kind: "unsupported",
      fileName: report.fileName,
      message: `Inline preview is not available for ${ext || "this"} files. Use Download to open locally.`,
    });
  } catch (err) {
    console.error("Report preview error:", err);
    return NextResponse.json({
      kind: "unsupported",
      fileName: report.fileName,
      message: "Unable to preview this file. Use Download to open it locally.",
    });
  }
}
