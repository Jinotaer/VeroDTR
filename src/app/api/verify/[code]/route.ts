import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeDtrPayloadHash } from "@/lib/verification";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;

  const snapshot = await prisma.dtrExportSnapshot.findUnique({
    where: { verificationCode: code },
    include: {
      student: {
        include: {
          user: { select: { fullName: true, email: true } },
          company: true,
          coordinator: { select: { fullName: true, departmentName: true } },
          attendanceLogs: true,
        },
      },
    },
  });

  if (!snapshot) {
    return NextResponse.json({ verified: false, error: "Verification code not found." }, { status: 404 });
  }

  const currentMonthLogs = snapshot.student.attendanceLogs
    .filter((l) => l.date.startsWith(snapshot.month) && l.status !== "REJECTED")
    .sort((a, b) => a.date.localeCompare(b.date));

  const currentHash = computeDtrPayloadHash(
    snapshot.student.studentNumber,
    snapshot.month,
    currentMonthLogs.map((l) => ({
      date: l.date,
      amIn: l.amIn ? l.amIn.toISOString() : null,
      amOut: l.amOut ? l.amOut.toISOString() : null,
      pmIn: l.pmIn ? l.pmIn.toISOString() : null,
      pmOut: l.pmOut ? l.pmOut.toISOString() : null,
      renderedMinutes: l.renderedMinutes,
      undertimeMinutes: l.undertimeMinutes,
      status: l.status,
    }))
  );

  const hashMatchesCurrentRecords = currentHash === snapshot.payloadHash;

  return NextResponse.json({
    verified: true,
    hashMatchesCurrentRecords,
    snapshot: {
      verificationCode: snapshot.verificationCode,
      month: snapshot.month,
      template: snapshot.template,
      format: snapshot.format,
      totalMinutes: snapshot.totalMinutes,
      daysPresent: snapshot.daysPresent,
      approvedDays: snapshot.approvedDays,
      payloadHash: snapshot.payloadHash,
      createdAt: snapshot.createdAt,
      student: {
        fullName: snapshot.student.user.fullName,
        studentNumber: snapshot.student.studentNumber,
        course: snapshot.student.course,
        section: snapshot.student.section,
        companyName: snapshot.student.company?.name || "Unassigned",
        coordinatorName: snapshot.student.coordinator?.fullName || "Unassigned",
        supervisorName: snapshot.student.supervisorName || snapshot.student.coordinator?.fullName || "Unassigned",
      },
    },
  });
}
