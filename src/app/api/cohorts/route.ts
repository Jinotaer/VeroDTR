import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { generateCohortCode } from "@/lib/cohorts";

const createCohortSchema = z.object({
  name: z.string().min(2).max(120),
  course: z.string().min(2).max(120),
  section: z.string().max(60).optional(),
  academicTerm: z.string().min(2).max(80).default("1st Sem 2026–2027"),
  requiredHours: z.coerce.number().int().min(40).max(2000).default(500),
});

async function generateUniqueCohortCode(seed: string): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const candidate = generateCohortCode(seed);
    const conflict = await prisma.ojtCohort.findUnique({ where: { inviteCode: candidate } });
    if (!conflict) return candidate;
  }
  return generateCohortCode("OJT");
}

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cohorts = await prisma.ojtCohort.findMany({
    where: { coordinatorId: user.id },
    include: {
      _count: {
        select: {
          students: true,
          activities: true,
        },
      },
      invitations: {
        where: { status: "PENDING" },
        select: { id: true, email: true, createdAt: true },
        orderBy: { createdAt: "desc" },
      },
      students: {
        include: {
          user: { select: { fullName: true, email: true } },
          company: { select: { name: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({
    cohorts: cohorts.map((c) => ({
      id: c.id,
      name: c.name,
      course: c.course,
      section: c.section,
      academicTerm: c.academicTerm,
      requiredHours: c.requiredHours,
      inviteCode: c.inviteCode,
      status: c.status,
      createdAt: c.createdAt,
      studentCount: c._count.students,
      activityCount: c._count.activities,
      pendingInvitations: c.invitations,
      students: c.students.map((s) => ({
        id: s.id,
        studentNumber: s.studentNumber,
        fullName: s.user.fullName,
        email: s.user.email,
        companyName: s.company?.name || "Unassigned",
        requiredHours: s.requiredHours,
      })),
    })),
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Only coordinators can create OJT cohorts." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const parsed = createCohortSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check all required cohort fields." }, { status: 400 });
  }

  const resolvedSection = parsed.data.section?.trim() || parsed.data.name.trim();
  const inviteCode = await generateUniqueCohortCode(resolvedSection);

  const cohort = await prisma.ojtCohort.create({
    data: {
      name: parsed.data.name.trim(),
      course: parsed.data.course.trim(),
      section: resolvedSection,
      academicTerm: parsed.data.academicTerm.trim(),
      requiredHours: parsed.data.requiredHours,
      inviteCode,
      coordinatorId: user.id,
    },
  });

  return NextResponse.json({ cohort }, { status: 201 });
}
