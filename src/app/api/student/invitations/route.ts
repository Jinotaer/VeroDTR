import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const respondSchema = z.object({
  invitationId: z.string().min(1),
  action: z.enum(["ACCEPT", "DECLINE"]),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const invitations = await prisma.cohortInvitation.findMany({
    where: {
      email: user.email.toLowerCase(),
      status: "PENDING",
      cohort: { status: "ACTIVE" },
    },
    include: {
      cohort: {
        include: {
          coordinator: { select: { fullName: true, departmentName: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    invitations: invitations.map((inv) => ({
      id: inv.id,
      cohortId: inv.cohortId,
      cohortName: inv.cohort.name,
      course: inv.cohort.course,
      section: inv.cohort.section,
      academicTerm: inv.cohort.academicTerm,
      requiredHours: inv.cohort.requiredHours,
      inviteCode: inv.cohort.inviteCode,
      coordinatorName: inv.cohort.coordinator.fullName,
      departmentName: inv.cohort.coordinator.departmentName || "OJT Department",
      createdAt: inv.createdAt,
    })),
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT" || !user.studentProfile) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = respondSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const invitation = await prisma.cohortInvitation.findUnique({
    where: { id: parsed.data.invitationId },
    include: {
      cohort: {
        include: { coordinator: { select: { id: true, fullName: true, departmentName: true } } },
      },
    },
  });

  if (!invitation || invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    return NextResponse.json({ error: "Invitation not found." }, { status: 404 });
  }

  if (parsed.data.action === "DECLINE") {
    await prisma.cohortInvitation.update({
      where: { id: invitation.id },
      data: { status: "DECLINED", respondedAt: new Date() },
    });
    return NextResponse.json({ ok: true, status: "DECLINED" });
  }

  await prisma.studentProfile.update({
    where: { id: user.studentProfile.id },
    data: {
      cohortId: invitation.cohort.id,
      coordinatorId: invitation.cohort.coordinatorId,
      course: invitation.cohort.course,
      section: invitation.cohort.section,
      requiredHours: invitation.cohort.requiredHours,
    },
  });

  await prisma.cohortInvitation.update({
    where: { id: invitation.id },
    data: { status: "ACCEPTED", respondedAt: new Date() },
  });

  await prisma.notification.create({
    data: {
      userId: invitation.cohort.coordinatorId,
      type: "STUDENT_JOINED",
      title: `Invitation Accepted: ${user.fullName}`,
      message: `${user.fullName} accepted your email invite and joined ${invitation.cohort.name}.`,
      link: "/coordinator/cohorts",
    },
  });

  return NextResponse.json({
    ok: true,
    status: "ACCEPTED",
    cohort: {
      id: invitation.cohort.id,
      name: invitation.cohort.name,
      coordinatorName: invitation.cohort.coordinator.fullName,
      departmentName: invitation.cohort.coordinator.departmentName || "OJT Department",
    },
  });
}
