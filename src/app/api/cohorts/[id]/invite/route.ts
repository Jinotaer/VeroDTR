import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { parseEmailList } from "@/lib/cohorts";

const inviteSchema = z.object({
  emailsText: z.string().min(3).max(4000),
});

const revokeSchema = z.object({
  invitationId: z.string().min(1),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: cohortId } = await context.params;
  const cohort = await prisma.ojtCohort.findUnique({ where: { id: cohortId } });
  if (!cohort || cohort.coordinatorId !== user.id) {
    return NextResponse.json({ error: "OJT Cohort not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please enter at least one email address." }, { status: 400 });
  }

  const { valid, invalid } = parseEmailList(parsed.data.emailsText);
  if (valid.length === 0) {
    return NextResponse.json(
      { error: "No valid email addresses found. Separate multiple emails with commas or new lines." },
      { status: 400 }
    );
  }

  const createdInvites = [];
  let notifiedExisting = 0;

  for (const email of valid) {
    const inv = await prisma.cohortInvitation.upsert({
      where: { cohortId_email: { cohortId, email } },
      update: {
        status: "PENDING",
        invitedById: user.id,
        respondedAt: null,
      },
      create: {
        cohortId,
        email,
        status: "PENDING",
        invitedById: user.id,
      },
    });
    createdInvites.push(inv);

    const existingStudent = await prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true },
    });

    if (existingStudent && existingStudent.role === "STUDENT") {
      notifiedExisting++;
      await prisma.notification.create({
        data: {
          userId: existingStudent.id,
          type: "COHORT_INVITE",
          title: `OJT Cohort Invitation: ${cohort.name}`,
          message: `${user.fullName} invited you to join ${cohort.name} (${cohort.academicTerm} · ${cohort.requiredHours} hrs).`,
          link: `/join/${cohort.inviteCode}`,
        },
      });
    }
  }

  return NextResponse.json(
    {
      invitedCount: createdInvites.length,
      notifiedExisting,
      invalidEmails: invalid,
      invitations: createdInvites,
    },
    { status: 201 }
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id: cohortId } = await context.params;
  const cohort = await prisma.ojtCohort.findUnique({ where: { id: cohortId } });
  if (!cohort || cohort.coordinatorId !== user.id) {
    return NextResponse.json({ error: "OJT Cohort not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = revokeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Missing invitationId." }, { status: 400 });
  }

  await prisma.cohortInvitation.deleteMany({
    where: { id: parsed.data.invitationId, cohortId },
  });

  return NextResponse.json({ ok: true });
}
