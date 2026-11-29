import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { normalizeInviteCode } from "@/lib/cohorts";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const normalized = normalizeInviteCode(code);

  const cohort = await prisma.ojtCohort.findUnique({
    where: { inviteCode: normalized },
    include: {
      coordinator: {
        select: { fullName: true, departmentName: true },
      },
      _count: { select: { students: true } },
    },
  });

  if (!cohort || cohort.status !== "ACTIVE") {
    return NextResponse.json(
      { error: `No active OJT Cohort found for code "${normalized}".` },
      { status: 404 }
    );
  }

  return NextResponse.json({
    cohort: {
      id: cohort.id,
      name: cohort.name,
      course: cohort.course,
      section: cohort.section,
      academicTerm: cohort.academicTerm,
      requiredHours: cohort.requiredHours,
      inviteCode: cohort.inviteCode,
      coordinatorName: cohort.coordinator.fullName,
      departmentName: cohort.coordinator.departmentName || "OJT Department",
      studentCount: cohort._count.students,
    },
  });
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Please sign in as an OJT Student to join." }, { status: 403 });
  }

  const { code } = await context.params;
  const normalized = normalizeInviteCode(code);

  const cohort = await prisma.ojtCohort.findUnique({
    where: { inviteCode: normalized },
    include: {
      coordinator: { select: { id: true, fullName: true, departmentName: true } },
    },
  });

  if (!cohort || cohort.status !== "ACTIVE") {
    return NextResponse.json(
      { error: `Invalid or archived OJT Cohort code "${normalized}".` },
      { status: 404 }
    );
  }

  await prisma.studentProfile.update({
    where: { id: user.studentProfile.id },
    data: {
      cohortId: cohort.id,
      coordinatorId: cohort.coordinatorId,
      course: cohort.course,
      section: cohort.section,
      requiredHours: cohort.requiredHours,
    },
  });

  await prisma.cohortInvitation.updateMany({
    where: { cohortId: cohort.id, email: user.email.toLowerCase(), status: "PENDING" },
    data: { status: "ACCEPTED", respondedAt: new Date() },
  });

  await prisma.notification.create({
    data: {
      userId: cohort.coordinatorId,
      type: "STUDENT_JOINED",
      title: `Intern Joined ${cohort.name}`,
      message: `${user.fullName} (${user.studentProfile.studentNumber}) joined ${cohort.name} via invite link.`,
      link: "/coordinator/cohorts",
    },
  });

  return NextResponse.json({
    cohort: {
      id: cohort.id,
      name: cohort.name,
      academicTerm: cohort.academicTerm,
      requiredHours: cohort.requiredHours,
      coordinatorName: cohort.coordinator.fullName,
      departmentName: cohort.coordinator.departmentName || "OJT Department",
    },
  });
}
