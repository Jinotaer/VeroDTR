import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { calculateDayMinutes, computeProgressSummary } from "@/lib/hours";

const punchSchema = z.object({
  action: z.enum(["AM_IN", "AM_OUT", "PM_IN", "PM_OUT", "MANUAL"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  taskNote: z.string().max(1000).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  evidenceDataUrl: z.string().max(4_000_000).optional(),
  evidenceType: z.enum(["CAMERA", "UPLOAD"]).optional(),
  amIn: z.string().optional().nullable(),
  amOut: z.string().optional().nullable(),
  pmIn: z.string().optional().nullable(),
  pmOut: z.string().optional().nullable(),
});

function todayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

async function saveEvidenceImage(
  dataUrl: string,
  studentId: string,
  date: string
): Promise<{ filePath: string; hash: string } | null> {
  const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i);
  if (!match) return null;

  const ext = match[1].toLowerCase() === "png" ? ".png" : ".jpg";
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) return null;

  const hash = crypto.createHash("sha256").update(buffer).digest("hex");
  const dir = path.join(process.cwd(), "uploads", "evidence");
  await fs.mkdir(dir, { recursive: true });
  const fileName = `${date}-${studentId.slice(-6)}-${Date.now()}${ext}`;
  await fs.writeFile(path.join(dir, fileName), buffer);

  return { filePath: `evidence/${fileName}`, hash };
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");
  const studentIdParam = searchParams.get("studentId");

  if (user.role === "STUDENT") {
    if (!user.studentProfile) {
      return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
    }
    const allLogs = await prisma.attendanceLog.findMany({
      where: { studentId: user.studentProfile.id },
      orderBy: { date: "desc" },
    });

    const filteredLogs = month
      ? allLogs.filter((l) => l.date.startsWith(month))
      : allLogs;

    const progress = computeProgressSummary(allLogs, user.studentProfile.requiredHours);
    const todayLog = allLogs.find((l) => l.date === todayDateString()) ?? null;

    return NextResponse.json({
      logs: filteredLogs,
      todayLog,
      progress,
    });
  }

  if (user.role === "SUPERVISOR") {
    const logs = await prisma.attendanceLog.findMany({
      where: {
        student: { supervisorId: user.id },
        ...(studentIdParam ? { studentId: studentIdParam } : {}),
        ...(month ? { date: { startsWith: month } } : {}),
      },
      include: {
        student: {
          include: {
            user: { select: { fullName: true, email: true } },
            company: true,
          },
        },
      },
      orderBy: [{ status: "asc" }, { date: "desc" }],
    });
    return NextResponse.json({ logs });
  }

  const logs = await prisma.attendanceLog.findMany({
    where: {
      ...(studentIdParam ? { studentId: studentIdParam } : {}),
      ...(month ? { date: { startsWith: month } } : {}),
    },
    include: {
      student: {
        include: {
          user: { select: { fullName: true, email: true } },
          company: true,
        },
      },
    },
    orderBy: { date: "desc" },
  });

  return NextResponse.json({ logs });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Only OJT students can log attendance." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = punchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid attendance payload." }, { status: 400 });
    }

    const date = parsed.data.date || todayDateString();
    const now = new Date();
    const studentId = user.studentProfile.id;

    const existing = await prisma.attendanceLog.findUnique({
      where: { studentId_date: { studentId, date } },
    });

    if (existing?.status === "APPROVED") {
      return NextResponse.json(
        { error: "This day's attendance is already approved and locked by your supervisor." },
        { status: 409 }
      );
    }

    let amIn = existing?.amIn ?? null;
    let amOut = existing?.amOut ?? null;
    let pmIn = existing?.pmIn ?? null;
    let pmOut = existing?.pmOut ?? null;

    if (parsed.data.action === "AM_IN") amIn = now;
    if (parsed.data.action === "AM_OUT") amOut = now;
    if (parsed.data.action === "PM_IN") pmIn = now;
    if (parsed.data.action === "PM_OUT") pmOut = now;
    if (parsed.data.action === "MANUAL") {
      const toDate = (t?: string | null) => (t ? new Date(`${date}T${t}:00`) : null);
      if (parsed.data.amIn !== undefined) amIn = toDate(parsed.data.amIn);
      if (parsed.data.amOut !== undefined) amOut = toDate(parsed.data.amOut);
      if (parsed.data.pmIn !== undefined) pmIn = toDate(parsed.data.pmIn);
      if (parsed.data.pmOut !== undefined) pmOut = toDate(parsed.data.pmOut);
    }

    let evidencePath = existing?.evidencePath ?? null;
    let evidenceType = existing?.evidenceType ?? null;
    let evidenceHash = existing?.evidenceHash ?? null;

    if (parsed.data.evidenceDataUrl) {
      const saved = await saveEvidenceImage(parsed.data.evidenceDataUrl, studentId, date);
      if (saved) {
        evidencePath = saved.filePath;
        evidenceHash = saved.hash;
        evidenceType = parsed.data.evidenceType || "UPLOAD";
      }
    }

    const { renderedMinutes, undertimeMinutes } = calculateDayMinutes({
      amIn,
      amOut,
      pmIn,
      pmOut,
    });

    const log = await prisma.attendanceLog.upsert({
      where: { studentId_date: { studentId, date } },
      update: {
        amIn,
        amOut,
        pmIn,
        pmOut,
        renderedMinutes,
        undertimeMinutes,
        taskNote: parsed.data.taskNote !== undefined ? parsed.data.taskNote : existing?.taskNote,
        latitude: parsed.data.latitude ?? existing?.latitude,
        longitude: parsed.data.longitude ?? existing?.longitude,
        evidencePath,
        evidenceType,
        evidenceHash,
        status: "PENDING",
      },
      create: {
        studentId,
        date,
        amIn,
        amOut,
        pmIn,
        pmOut,
        renderedMinutes,
        undertimeMinutes,
        taskNote: parsed.data.taskNote ?? null,
        latitude: parsed.data.latitude ?? null,
        longitude: parsed.data.longitude ?? null,
        evidencePath,
        evidenceType,
        evidenceHash,
        status: "PENDING",
      },
    });

    return NextResponse.json({ log }, { status: 201 });
  } catch (err) {
    console.error("Attendance POST error:", err);
    return NextResponse.json({ error: "Failed to save attendance log." }, { status: 500 });
  }
}
