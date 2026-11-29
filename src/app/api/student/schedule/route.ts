import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import {
  computeExpectedDailyMinutes,
  validateShiftSchedule,
} from "@/lib/schedule";

const scheduleSchema = z.object({
  scheduleAmIn: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  scheduleAmOut: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  schedulePmIn: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
  schedulePmOut: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Only OJT students can access shift schedules." }, { status: 403 });
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { id: user.studentProfile.id },
    select: {
      scheduleAmIn: true,
      scheduleAmOut: true,
      schedulePmIn: true,
      schedulePmOut: true,
      scheduleConfigured: true,
    },
  });

  if (!profile) {
    return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
  }

  return NextResponse.json({
    schedule: {
      ...profile,
      expectedDailyMinutes: computeExpectedDailyMinutes(profile),
    },
  });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Only OJT students can update their shift schedule." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = scheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide valid 24-hour times (HH:MM) for AM and PM shifts." },
        { status: 400 }
      );
    }

    const check = validateShiftSchedule(parsed.data);
    if (!check.valid) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }

    const updated = await prisma.studentProfile.update({
      where: { id: user.studentProfile.id },
      data: {
        scheduleAmIn: parsed.data.scheduleAmIn,
        scheduleAmOut: parsed.data.scheduleAmOut,
        schedulePmIn: parsed.data.schedulePmIn,
        schedulePmOut: parsed.data.schedulePmOut,
        scheduleConfigured: true,
      },
      select: {
        scheduleAmIn: true,
        scheduleAmOut: true,
        schedulePmIn: true,
        schedulePmOut: true,
        scheduleConfigured: true,
      },
    });

    return NextResponse.json({
      schedule: {
        ...updated,
        expectedDailyMinutes: check.expectedDailyMinutes,
      },
    });
  } catch (err) {
    console.error("Student schedule PATCH error:", err);
    return NextResponse.json({ error: "Failed to save shift schedule." }, { status: 500 });
  }
}
