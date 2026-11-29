import ExcelJS from "exceljs";
import { DtrExportPayload } from "./dtr-pdf";
import { formatTime12h } from "./hours";

function getDaysInMonth(ym: string): number {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

export async function generateDtrExcel(payload: DtrExportPayload): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "VeroDTR";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("CSC Form 48 DTR");

  sheet.columns = [
    { key: "day", width: 8 },
    { key: "amIn", width: 14 },
    { key: "amOut", width: 14 },
    { key: "pmIn", width: 14 },
    { key: "pmOut", width: 14 },
    { key: "renderedHrs", width: 14 },
    { key: "utHrs", width: 10 },
    { key: "utMins", width: 10 },
    { key: "status", width: 12 },
    { key: "note", width: 38 },
  ];

  // Title block
  sheet.mergeCells("A1:J1");
  sheet.getCell("A1").value = "Civil Service Form No. 48 — DAILY TIME RECORD (VeroDTR)";
  sheet.getCell("A1").font = { bold: true, size: 13 };
  sheet.getCell("A1").alignment = { horizontal: "center" };

  sheet.mergeCells("A2:E2");
  sheet.getCell("A2").value = `Student: ${payload.studentName} (${payload.studentNumber})`;
  sheet.mergeCells("F2:J2");
  sheet.getCell("F2").value = `Month: ${payload.month} | Verification Code: ${payload.verificationCode}`;

  sheet.mergeCells("A3:E3");
  sheet.getCell("A3").value = `Course/Section: ${payload.course} - ${payload.section}`;
  sheet.mergeCells("F3:J3");
  sheet.getCell("F3").value = `Host Company: ${payload.companyName} | Supervisor: ${payload.supervisorName}`;

  // Header row
  const headerRow = sheet.addRow([
    "Day",
    "AM Arrival",
    "AM Departure",
    "PM Arrival",
    "PM Departure",
    "Rendered (Hrs)",
    "UT Hrs",
    "UT Mins",
    "Status",
    "Daily Accomplishment",
  ]);

  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
    };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  });

  const totalDays = getDaysInMonth(payload.month);
  const logByDay = new Map<number, (typeof payload.logs)[number]>();
  for (const log of payload.logs) {
    const dayNum = Number(log.date.split("-")[2]);
    if (!Number.isNaN(dayNum)) {
      logByDay.set(dayNum, log);
    }
  }

  const firstDataRow = 5;
  for (let day = 1; day <= totalDays; day++) {
    const entry = logByDay.get(day);
    const active = entry && entry.status !== "REJECTED";
    const row = sheet.addRow([
      day,
      active ? formatTime12h(entry.amIn) : "",
      active ? formatTime12h(entry.amOut) : "",
      active ? formatTime12h(entry.pmIn) : "",
      active ? formatTime12h(entry.pmOut) : "",
      active ? Number((entry.renderedMinutes / 60).toFixed(2)) : 0,
      active ? Math.floor(entry.undertimeMinutes / 60) : 0,
      active ? entry.undertimeMinutes % 60 : 0,
      active ? entry.status : "",
      active ? entry.taskNote || "" : "",
    ]);

    row.eachCell((cell, colNumber) => {
      cell.border = {
        top: { style: "thin", color: { argb: "FFE2E8F0" } },
        left: { style: "thin", color: { argb: "FFE2E8F0" } },
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
      if (colNumber <= 9) {
        cell.alignment = { horizontal: "center" };
      }
    });
  }

  const lastDataRow = firstDataRow + totalDays - 1;
  const totalRow = sheet.addRow([
    "TOTAL",
    "",
    "",
    "",
    "",
    { formula: `SUM(F${firstDataRow}:F${lastDataRow})` },
    { formula: `SUM(G${firstDataRow}:G${lastDataRow})` },
    { formula: `SUM(H${firstDataRow}:H${lastDataRow})` },
    "",
    `SHA-256: ${payload.payloadHash.slice(0, 20)}...`,
  ]);

  totalRow.eachCell((cell) => {
    cell.font = { bold: true };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF1F5F9" },
    };
    cell.border = {
      top: { style: "medium" },
      bottom: { style: "medium" },
      left: { style: "thin" },
      right: { style: "thin" },
    };
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
