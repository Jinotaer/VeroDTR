import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/storage";
import { calculateDayMinutes, computeProgressSummary } from "@/lib/hours";
import {
  computeExpectedDailyMinutes,
  getPunchWindowStatus,
  type ShiftSchedule,
} from "@/lib/schedule";

const punchSchema = z.object({
  action: z.enum(["AM_IN", "AM_OUT", "PM_IN", "PM_OUT", "MANUAL"]),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  taskNote: z.string().max(1000).optional(),
  manualReason: z.string().max(500).optional(),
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
  const fileName = `${date}-${studentId.slice(-6)}-${Date.now()}${ext}`;
  const relativePath = `evidence/${fileName}`;
  await saveUploadedFile(
    relativePath,
    buffer,
    ext === ".png" ? "image/png" : "image/jpeg"
  );

  return { filePath: relativePath, hash };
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
    const schedule: ShiftSchedule = {
      scheduleAmIn: user.studentProfile.scheduleAmIn || "08:00",
      scheduleAmOut: user.studentProfile.scheduleAmOut || "12:00",
      schedulePmIn: user.studentProfile.schedulePmIn || "13:00",
      schedulePmOut: user.studentProfile.schedulePmOut || "17:00",
      scheduleConfigured: Boolean(user.studentProfile.scheduleConfigured),
    };

    return NextResponse.json({
      logs: filteredLogs,
      todayLog,
      progress,
      schedule,
    });
  }

  // Coordinator sees attendance logs only for students enrolled in their department
  const logs = await prisma.attendanceLog.findMany({
    where: {
      student: { coordinatorId: user.id },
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
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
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

    const isManual = parsed.data.action === "MANUAL";
    if (isManual && (!parsed.data.manualReason || parsed.data.manualReason.trim().length < 5)) {
      return NextResponse.json(
        { error: "Please provide a short reason (at least 5 characters) for a manual attendance request." },
        { status: 400 }
      );
    }

    // Live punches are always locked to today's server date (cannot backdate)
    const date = isManual ? parsed.data.date || todayDateString() : todayDateString();
    const now = new Date();
    const studentId = user.studentProfile.id;

    const existing = await prisma.attendanceLog.findUnique({
      where: { studentId_date: { studentId, date } },
    });

    const schedule: ShiftSchedule = {
      scheduleAmIn: user.studentProfile.scheduleAmIn || "08:00",
      scheduleAmOut: user.studentProfile.scheduleAmOut || "12:00",
      schedulePmIn: user.studentProfile.schedulePmIn || "13:00",
      schedulePmOut: user.studentProfile.schedulePmOut || "17:00",
      scheduleConfigured: Boolean(user.studentProfile.scheduleConfigured),
    };

    if (!isManual) {
      const windowStatus = getPunchWindowStatus(
        parsed.data.action as "AM_IN" | "AM_OUT" | "PM_IN" | "PM_OUT",
        schedule,
        now,
        existing
      );
      if (windowStatus.state !== "OPEN") {
        return NextResponse.json(
          { error: windowStatus.reason },
          { status: 409 }
        );
      }
    }

    let amIn = existing?.amIn ?? null;
    let amOut = existing?.amOut ?? null;
    let pmIn = existing?.pmIn ?? null;
    let pmOut = existing?.pmOut ?? null;

    if (parsed.data.action === "AM_IN") amIn = now;
    if (parsed.data.action === "AM_OUT") amOut = now;
    if (parsed.data.action === "PM_IN") pmIn = now;
    if (parsed.data.action === "PM_OUT") pmOut = now;
    if (isManual) {
      const toDate = (t?: string | null) => (t ? new Date(`${date}T${t}:00`) : null);
      if (parsed.data.amIn !== undefined) amIn = toDate(parsed.data.amIn);
      if (parsed.data.amOut !== undefined) amOut = toDate(parsed.data.amOut);
      if (parsed.data.pmIn !== undefined) pmIn = toDate(parsed.data.pmIn);
      if (parsed.data.pmOut !== undefined) pmOut = toDate(parsed.data.pmOut);
    }

    const entryMode = isManual || existing?.entryMode === "MANUAL" ? "MANUAL" : "LIVE";
    const manualReason = isManual
      ? parsed.data.manualReason?.trim() || null
      : existing?.manualReason ?? null;

    let evidencePath = existing?.evidencePath ?? null;
    let evidenceType = existing?.evidenceType ?? null;
    let evidenceHash = existing?.evidenceHash ?? null;

    if (parsed.data.evidenceDataUrl) {
      const saved = await saveEvidenceImage(parsed.data.evidenceDataUrl, studentId, date);
      if (!saved) {
        return NextResponse.json(
          { error: "Invalid photo proof image. Please retake or upload a valid PNG/JPEG photo (up to 3 MB)." },
          { status: 400 }
        );
      }
      evidencePath = saved.filePath;
      evidenceHash = saved.hash;
      evidenceType = parsed.data.evidenceType || "UPLOAD";
    }

    if (!evidencePath) {
      return NextResponse.json(
        { error: "Photo proof is required to record attendance. Please capture or upload a watermarked photo." },
        { status: 400 }
      );
    }

    const expectedDailyMinutes = computeExpectedDailyMinutes(schedule);
    const { renderedMinutes, undertimeMinutes } = calculateDayMinutes(
      {
        amIn,
        amOut,
        pmIn,
        pmOut,
      },
      expectedDailyMinutes
    );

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
        entryMode,
        manualReason,
        status: "RECORDED",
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
        entryMode,
        manualReason,
        status: "RECORDED",
      },
    });

    return NextResponse.json({ log }, { status: 201 });
  } catch (err) {
    console.error("Attendance POST error:", err);
    return NextResponse.json({ error: "Failed to save attendance log." }, { status: 500 });
  }
}
