import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { computeStudentActivityState } from "@/lib/activities";

const createActivitySchema = z.object({
  title: z.string().min(2).max(200),
  instructions: z.string().max(4000).optional().nullable(),
  topic: z.string().min(1).max(80).default("Weekly Reports"),
  reportType: z.enum(["WEEKLY", "MIDTERM", "FINAL", "GENERAL"]).default("WEEKLY"),
  weekNumber: z.coerce.number().int().min(1).max(52).optional().nullable(),
  points: z.coerce.number().int().min(0).max(1000).default(100),
  dueDate: z.string().optional().nullable(),
  allowLateSubmissions: z.boolean().default(true),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const activities = await prisma.activity.findMany({
    include: {
      createdBy: { select: { fullName: true } },
      submissions: {
        select: {
          id: true,
          studentId: true,
          fileName: true,
          status: true,
          isLate: true,
          grade: true,
          feedback: true,
          turnedInAt: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (user.role === "STUDENT" && user.studentProfile) {
    const myStudentId = user.studentProfile.id;
    const mapped = activities.map((a) => {
      const mySubmission = a.submissions.find((s) => s.studentId === myStudentId) ?? null;
      const studentState = computeStudentActivityState(a, mySubmission);
      return {
        id: a.id,
        title: a.title,
        instructions: a.instructions,
        topic: a.topic,
        reportType: a.reportType,
        weekNumber: a.weekNumber,
        points: a.points,
        dueDate: a.dueDate,
        allowLateSubmissions: a.allowLateSubmissions,
        status: a.status,
        createdByName: a.createdBy.fullName,
        createdAt: a.createdAt,
        studentState,
        mySubmission,
      };
    });
    return NextResponse.json({ activities: mapped });
  }

  // Coordinator / Supervisor view
  const totalStudents = await prisma.studentProfile.count();
  const mapped = activities.map((a) => {
    const turnedInCount = a.submissions.length;
    const gradedCount = a.submissions.filter((s) => s.status === "APPROVED").length;
    const lateCount = a.submissions.filter((s) => s.isLate).length;
    return {
      id: a.id,
      title: a.title,
      instructions: a.instructions,
      topic: a.topic,
      reportType: a.reportType,
      weekNumber: a.weekNumber,
      points: a.points,
      dueDate: a.dueDate,
      allowLateSubmissions: a.allowLateSubmissions,
      status: a.status,
      createdByName: a.createdBy.fullName,
      createdAt: a.createdAt,
      turnedInCount,
      gradedCount,
      lateCount,
      totalStudents,
    };
  });

  return NextResponse.json({ activities: mapped });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Only OJT coordinators can create activities." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createActivitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please check the activity title and fields." },
        { status: 400 }
      );
    }

    const dueDate =
      parsed.data.dueDate && parsed.data.dueDate.trim() !== ""
        ? new Date(parsed.data.dueDate)
        : null;

    if (dueDate && Number.isNaN(dueDate.getTime())) {
      return NextResponse.json({ error: "Invalid due date format." }, { status: 400 });
    }

    const activity = await prisma.activity.create({
      data: {
        title: parsed.data.title.trim(),
        instructions: parsed.data.instructions?.trim() || null,
        topic: parsed.data.topic.trim(),
        reportType: parsed.data.reportType,
        weekNumber: parsed.data.weekNumber ?? null,
        points: parsed.data.points,
        dueDate,
        allowLateSubmissions: parsed.data.allowLateSubmissions,
        status: "OPEN",
        createdById: user.id,
      },
    });

    // Notify all enrolled OJT students
    const students = await prisma.user.findMany({
      where: { role: "STUDENT" },
      select: { id: true },
    });

    if (students.length > 0) {
      const dueStr = dueDate
        ? ` — due ${dueDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
        : "";
      await prisma.notification.createMany({
        data: students.map((s) => ({
          userId: s.id,
          type: "ACTIVITY_POSTED",
          title: `New Narrative Report Bin: ${activity.title}`,
          message: `${user.fullName} posted a new submission bin${dueStr}.`,
          link: `/student/reports/${activity.id}`,
        })),
      });
    }

    return NextResponse.json(
      { activity, notifiedStudentsCount: students.length },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create activity error:", err);
    return NextResponse.json({ error: "Failed to create activity." }, { status: 500 });
  }
}
