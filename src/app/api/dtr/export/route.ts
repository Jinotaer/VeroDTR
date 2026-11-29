import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { computeDtrPayloadHash, generateQrDataUrl, generateVerificationCode } from "@/lib/verification";
import { generateDtrPdf } from "@/lib/dtr-pdf";
import { generateDtrExcel } from "@/lib/dtr-excel";

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const month = searchParams.get("month") || defaultMonth;
  const format = (searchParams.get("format") || "pdf").toLowerCase();
  const template = (searchParams.get("template") || "CSC48").toUpperCase() === "SCHOOL" ? "SCHOOL" : "CSC48";
  const studentIdParam = searchParams.get("studentId");

  if (!/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: "Invalid month format. Expected YYYY-MM." }, { status: 400 });
  }

  let targetStudentId: string | null = null;
  if (user.role === "STUDENT") {
    targetStudentId = user.studentProfile?.id ?? null;
  } else {
    targetStudentId = studentIdParam;
  }

  if (!targetStudentId) {
    return NextResponse.json({ error: "Student profile not specified." }, { status: 400 });
  }

  const student = await prisma.studentProfile.findUnique({
    where: { id: targetStudentId },
    include: {
      user: true,
      company: true,
      coordinator: true,
      attendanceLogs: true,
    },
  });

  if (!student) {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }

  if (user.role === "COORDINATOR" && student.coordinatorId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const monthLogs = student.attendanceLogs
    .filter((l) => l.date.startsWith(month) && l.status !== "REJECTED")
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalMinutes = monthLogs.reduce((acc, l) => acc + l.renderedMinutes, 0);
  const cumulativeMinutes = student.attendanceLogs
    .filter((l) => l.status !== "REJECTED")
    .reduce((acc, l) => acc + l.renderedMinutes, 0);
  const approvedDays = monthLogs.filter((l) => l.status === "APPROVED").length;

  const payloadHash = computeDtrPayloadHash(
    student.studentNumber,
    month,
    monthLogs.map((l) => ({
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

  const verificationCode = generateVerificationCode(month);
  const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  const verificationUrl = `${origin}/verify/${verificationCode}`;
  const qrDataUrl = await generateQrDataUrl(verificationUrl);

  await prisma.dtrExportSnapshot.create({
    data: {
      verificationCode,
      studentId: student.id,
      month,
      template,
      format: format === "xlsx" ? "XLSX" : "PDF",
      totalMinutes,
      daysPresent: monthLogs.length,
      approvedDays,
      payloadHash,
    },
  });

  const exportPayload = {
    studentName: student.user.fullName,
    studentNumber: student.studentNumber,
    course: student.course,
    section: student.section,
    companyName: student.company?.name || "Unassigned Host Company",
    companyAddress: student.company?.address || "",
    supervisorName:
      student.supervisorName || student.coordinator?.fullName || "Department OJT Coordinator",
    supervisorSignatureDataUrl: student.coordinator?.signatureDataUrl ?? null,
    month,
    requiredHours: student.requiredHours,
    cumulativeMinutes,
    logs: monthLogs,
    template: template as "CSC48" | "SCHOOL",
    verificationCode,
    verificationUrl,
    qrDataUrl,
    payloadHash,
  };

  const safeName = student.user.fullName.replace(/[^a-zA-Z0-9]+/g, "_");

  if (format === "xlsx") {
    const buffer = await generateDtrExcel(exportPayload);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="DTR_${safeName}_${month}_${template}.xlsx"`,
        "X-Verification-Code": verificationCode,
      },
    });
  }

  const buffer = generateDtrPdf(exportPayload);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="DTR_${safeName}_${month}_${template}.pdf"`,
      "X-Verification-Code": verificationCode,
    },
  });
}
