import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { computeProgressSummary } from "@/lib/hours";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "COORDINATOR") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const students = await prisma.studentProfile.findMany({
    where: { coordinatorId: user.id },
    include: {
      user: { select: { fullName: true, email: true } },
      company: { select: { name: true } },
      cohort: { select: { name: true, academicTerm: true } },
      attendanceLogs: true,
      narrativeReports: { select: { status: true, grade: true } },
      complianceDocuments: { select: { status: true } },
    },
    orderBy: [{ cohort: { name: "asc" } }, { user: { fullName: "asc" } }],
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "VeroDTR";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("OJT Masterlist", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  const deptTitle = user.departmentName || "OJT Department";
  const exportDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  // Title banner
  sheet.mergeCells("A1:M1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = `VeroDTR — ${deptTitle} OJT Student Masterlist`;
  titleCell.font = { name: "Calibri", size: 15, bold: true, color: { argb: "FF0F172A" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };
  sheet.getRow(1).height = 28;

  sheet.mergeCells("A2:M2");
  const subCell = sheet.getCell("A2");
  subCell.value = `Coordinator: ${user.fullName}  |  Enrolled Interns: ${students.length}  |  Generated: ${exportDate}`;
  subCell.font = { name: "Calibri", size: 10, color: { argb: "FF475569" } };
  sheet.getRow(2).height = 20;

  sheet.getRow(3).height = 8;

  const headers = [
    "Student ID",
    "Full Name",
    "Email",
    "Cohort",
    "Course & Section",
    "Host Company",
    "Supervisor",
    "Rendered Hrs",
    "Remaining Hrs",
    "Required Hrs",
    "Completion %",
    "Compliance Docs",
    "Avg Report Grade",
  ];

  const headerRow = sheet.getRow(4);
  headerRow.values = headers;
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: "FF1D4ED8" } },
      bottom: { style: "thin", color: { argb: "FF1D4ED8" } },
    };
  });

  students.forEach((s, idx) => {
    const progress = computeProgressSummary(s.attendanceLogs, s.requiredHours);
    const renderedHrs = Number((progress.renderedMinutes / 60).toFixed(2));
    const remainingHrs = Number((progress.remainingMinutes / 60).toFixed(2));
    const verifiedDocs = s.complianceDocuments.filter((d) => d.status === "VERIFIED").length;
    const gradedReports = s.narrativeReports.filter((r) => typeof r.grade === "number");
    const avgGrade =
      gradedReports.length > 0
        ? `${(
            gradedReports.reduce((sum, r) => sum + (r.grade || 0), 0) / gradedReports.length
          ).toFixed(1)}%`
        : "—";

    const row = sheet.addRow([
      s.studentNumber,
      s.user.fullName,
      s.user.email,
      s.cohort?.name || "Unassigned",
      `${s.course} (${s.section})`,
      s.company?.name || "Unassigned",
      s.supervisorName || "On-site Supervisor",
      renderedHrs,
      remainingHrs,
      s.requiredHours,
      `${progress.completionPercent}%`,
      `${verifiedDocs} / 5`,
      avgGrade,
    ]);
    row.height = 21;
    if (idx % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      });
    }
    row.eachCell((cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF0F172A" } };
      cell.alignment = {
        vertical: "middle",
        horizontal: colNumber >= 8 ? "center" : "left",
      };
      cell.border = {
        bottom: { style: "hair", color: { argb: "FFE2E8F0" } },
      };
    });
  });

  const colWidths = [18, 24, 28, 22, 26, 26, 22, 14, 14, 13, 14, 16, 17];
  colWidths.forEach((w, i) => {
    sheet.getColumn(i + 1).width = w;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const safeDept = deptTitle.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "OJT";
  const dateStamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="VeroDTR_${safeDept}_Masterlist_${dateStamp}.xlsx"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
