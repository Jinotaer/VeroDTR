import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { normalizeInviteCode } from "@/lib/cohorts";

const joinSchema = z.object({
  inviteCode: z.string().min(3).max(40),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Only OJT students can join a cohort." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = joinSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter a valid invite code." }, { status: 400 });
  }

  const normalizedCode = normalizeInviteCode(parsed.data.inviteCode);

  // 1. Try OJT Cohort invite code first
  const cohort = await prisma.ojtCohort.findUnique({
    where: { inviteCode: normalizedCode },
    include: {
      coordinator: { select: { id: true, fullName: true, departmentName: true } },
    },
  });

  if (cohort && cohort.status === "ACTIVE") {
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
        message: `${user.fullName} (${user.studentProfile.studentNumber}) enrolled in ${cohort.name}.`,
        link: "/coordinator/cohorts",
      },
    });

    return NextResponse.json({
      cohort: {
        id: cohort.id,
        name: cohort.name,
        academicTerm: cohort.academicTerm,
        requiredHours: cohort.requiredHours,
      },
      coordinator: {
        id: cohort.coordinator.id,
        fullName: cohort.coordinator.fullName,
        departmentName: cohort.coordinator.departmentName || "OJT Department",
        inviteCode: cohort.inviteCode,
      },
    });
  }

  // 2. Fallback: legacy department-level coordinator invite code
  const coordinator = await prisma.user.findFirst({
    where: { role: "COORDINATOR", inviteCode: normalizedCode },
    select: { id: true, fullName: true, departmentName: true, inviteCode: true },
  });

  if (!coordinator) {
    return NextResponse.json(
      { error: `No OJT Cohort found for code "${normalizedCode}". Check the code with your Coordinator.` },
      { status: 404 }
    );
  }

  await prisma.studentProfile.update({
    where: { id: user.studentProfile.id },
    data: { coordinatorId: coordinator.id },
  });

  await prisma.notification.create({
    data: {
      userId: coordinator.id,
      type: "STUDENT_JOINED",
      title: `New Intern Joined: ${user.fullName}`,
      message: `${user.fullName} (${user.studentProfile.studentNumber}) enrolled using invite code ${coordinator.inviteCode}.`,
      link: "/coordinator/students",
    },
  });

  return NextResponse.json({
    coordinator: {
      id: coordinator.id,
      fullName: coordinator.fullName,
      departmentName: coordinator.departmentName || "OJT Department",
      inviteCode: coordinator.inviteCode,
    },
  });
}
