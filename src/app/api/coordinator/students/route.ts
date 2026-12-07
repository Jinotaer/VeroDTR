import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { computeProgressSummary } from "@/lib/hours";

const updateStudentSchema = z.object({
  studentId: z.string().min(1),
  requiredHours: z.coerce.number().int().min(40).max(2000),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const students = await prisma.studentProfile.findMany({
    where: { coordinatorId: user.id },
    include: {
      user: { select: { id: true, fullName: true, email: true } },
      company: true,
      attendanceLogs: true,
      narrativeReports: { orderBy: { createdAt: "desc" } },
      complianceDocuments: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const enriched = students.map((s) => {
    const progress = computeProgressSummary(s.attendanceLogs, s.requiredHours);
    const pendingAttendanceCount = s.attendanceLogs.filter((l) => l.status === "PENDING").length;
    const submittedReportsCount = s.narrativeReports.filter((r) => r.status === "SUBMITTED").length;

    return {
      id: s.id,
      studentNumber: s.studentNumber,
      fullName: s.user.fullName,
      email: s.user.email,
      course: s.course,
      section: s.section,
      requiredHours: s.requiredHours,
      companyName: s.company?.name || "Unassigned",
      supervisorName: s.supervisorName || "On-site Supervisor",
      progress,
      pendingAttendanceCount,
      submittedReportsCount,
      totalReportsCount: s.narrativeReports.length,
      verifiedDocsCount: s.complianceDocuments.filter((d) => d.status === "VERIFIED").length,
    };
  });

  return NextResponse.json({ students: enriched });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Only coordinators can update student requirements." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateStudentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const existing = await prisma.studentProfile.findUnique({
    where: { id: parsed.data.studentId },
    select: { id: true, coordinatorId: true },
  });
  if (!existing || existing.coordinatorId !== user.id) {
    return NextResponse.json({ error: "Student not found in your department." }, { status: 404 });
  }

  const updated = await prisma.studentProfile.update({
    where: { id: parsed.data.studentId },
    data: { requiredHours: parsed.data.requiredHours },
  });

  return NextResponse.json({ student: updated });
}
