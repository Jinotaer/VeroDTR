import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { generateCohortCode } from "@/lib/cohorts";

const updateCohortSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  course: z.string().min(2).max(120).optional(),
  section: z.string().min(1).max(60).optional(),
  academicTerm: z.string().min(2).max(80).optional(),
  requiredHours: z.coerce.number().int().min(40).max(2000).optional(),
  status: z.enum(["ACTIVE", "ARCHIVED"]).optional(),
  regenerateCode: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.ojtCohort.findUnique({ where: { id } });
  if (!existing || existing.coordinatorId !== user.id) {
    return NextResponse.json({ error: "OJT Cohort not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = updateCohortSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }

  let nextCode = existing.inviteCode;
  if (parsed.data.regenerateCode) {
    for (let i = 0; i < 8; i++) {
      const candidate = generateCohortCode(parsed.data.section || existing.section);
      const conflict = await prisma.ojtCohort.findUnique({ where: { inviteCode: candidate } });
      if (!conflict) {
        nextCode = candidate;
        break;
      }
    }
  }

  const updated = await prisma.ojtCohort.update({
    where: { id },
    data: {
      name: parsed.data.name?.trim() ?? existing.name,
      course: parsed.data.course?.trim() ?? existing.course,
      section: parsed.data.section?.trim() ?? existing.section,
      academicTerm: parsed.data.academicTerm?.trim() ?? existing.academicTerm,
      requiredHours: parsed.data.requiredHours ?? existing.requiredHours,
      status: parsed.data.status ?? existing.status,
      inviteCode: nextCode,
    },
  });

  return NextResponse.json({ cohort: updated });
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
  const existing = await prisma.ojtCohort.findUnique({ where: { id } });
  if (!existing || existing.coordinatorId !== user.id) {
    return NextResponse.json({ error: "OJT Cohort not found." }, { status: 404 });
  }

  await prisma.ojtCohort.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
