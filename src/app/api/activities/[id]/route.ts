import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { computeStudentActivityState } from "@/lib/activities";

const updateSchema = z.object({
  status: z.enum(["OPEN", "CLOSED"]).optional(),
  allowLateSubmissions: z.boolean().optional(),
  title: z.string().min(2).max(200).optional(),
  instructions: z.string().max(4000).optional().nullable(),
  dueDate: z.string().optional().nullable(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const activity = await prisma.activity.findUnique({
    where: { id },
    include: {
      createdBy: { select: { fullName: true, email: true } },
      submissions: {
        include: {
          attachments: { orderBy: { createdAt: "asc" } },
          student: {
            include: {
              user: { select: { fullName: true, email: true } },
              company: { select: { name: true } },
            },
          },
        },
      },
    },
  });

  if (!activity) {
    return NextResponse.json({ error: "Activity not found." }, { status: 404 });
  }

  if (user.role === "STUDENT" && user.studentProfile) {
    if (
      user.studentProfile.coordinatorId !== activity.createdById ||
      (activity.cohortId && user.studentProfile.cohortId !== activity.cohortId)
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const mySubmission =
      activity.submissions.find((s) => s.studentId === user.studentProfile!.id) ?? null;
    const studentState = computeStudentActivityState(activity, mySubmission);
    return NextResponse.json({
      activity: {
        id: activity.id,
        title: activity.title,
        instructions: activity.instructions,
        topic: activity.topic,
        reportType: activity.reportType,
        weekNumber: activity.weekNumber,
        points: activity.points,
        dueDate: activity.dueDate,
        allowLateSubmissions: activity.allowLateSubmissions,
        status: activity.status,
        createdByName: activity.createdBy.fullName,
        createdAt: activity.createdAt,
        studentState,
        mySubmission,
      },
    });
  }

  if (user.role !== "COORDINATOR" || activity.createdById !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Coordinator view: roster scoped to target cohort (or all department students)
  const allStudents = await prisma.studentProfile.findMany({
    where: activity.cohortId
      ? { cohortId: activity.cohortId }
      : { coordinatorId: user.id },
    include: {
      user: { select: { fullName: true, email: true } },
      company: { select: { name: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const roster = allStudents.map((stu) => {
    const sub = activity.submissions.find((s) => s.studentId === stu.id) ?? null;
    const state = computeStudentActivityState(activity, sub);
    return {
      studentId: stu.id,
      fullName: stu.user.fullName,
      email: stu.user.email,
      studentNumber: stu.studentNumber,
      course: stu.course,
      section: stu.section,
      companyName: stu.company?.name ?? "Unassigned",
      state,
      submission: sub
        ? {
            id: sub.id,
            fileName: sub.fileName,
            fileSize: sub.fileSize,
            attachments: sub.attachments.map((a) => ({
              id: a.id,
              fileName: a.fileName,
              fileSize: a.fileSize,
              mimeType: a.mimeType,
            })),
            summary: sub.summary,
            status: sub.status,
            isLate: sub.isLate,
            grade: sub.grade,
            feedback: sub.feedback,
            turnedInAt: sub.turnedInAt,
          }
        : null,
    };
  });

  return NextResponse.json({
    activity: {
      id: activity.id,
      title: activity.title,
      instructions: activity.instructions,
      topic: activity.topic,
      reportType: activity.reportType,
      weekNumber: activity.weekNumber,
      points: activity.points,
      dueDate: activity.dueDate,
      allowLateSubmissions: activity.allowLateSubmissions,
      status: activity.status,
      createdByName: activity.createdBy.fullName,
      createdAt: activity.createdAt,
    },
    roster,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.activity.findUnique({ where: { id }, select: { createdById: true } });
  if (!existing || existing.createdById !== user.id) {
    return NextResponse.json({ error: "Activity not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const updated = await prisma.activity.update({
    where: { id },
    data: {
      ...(parsed.data.status ? { status: parsed.data.status } : {}),
      ...(parsed.data.allowLateSubmissions !== undefined
        ? { allowLateSubmissions: parsed.data.allowLateSubmissions }
        : {}),
      ...(parsed.data.title ? { title: parsed.data.title.trim() } : {}),
      ...(parsed.data.instructions !== undefined
        ? { instructions: parsed.data.instructions?.trim() || null }
        : {}),
      ...(parsed.data.dueDate !== undefined
        ? { dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null }
        : {}),
    },
  });

  return NextResponse.json({ activity: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.activity.findUnique({ where: { id }, select: { createdById: true } });
  if (!existing || existing.createdById !== user.id) {
    return NextResponse.json({ error: "Activity not found." }, { status: 404 });
  }

  await prisma.activity.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
