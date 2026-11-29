import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatMinutesAsHours, formatTime12h } from "./hours";

export interface DtrDayEntry {
  date: string; // YYYY-MM-DD
  amIn: Date | string | null;
  amOut: Date | string | null;
  pmIn: Date | string | null;
  pmOut: Date | string | null;
  renderedMinutes: number;
  undertimeMinutes: number;
  taskNote?: string | null;
  status: string;
}

export interface DtrExportPayload {
  studentName: string;
  studentNumber: string;
  course: string;
  section: string;
  companyName: string;
  companyAddress: string;
  supervisorName: string;
  supervisorSignatureDataUrl?: string | null;
  month: string; // YYYY-MM
  requiredHours: number;
  cumulativeMinutes: number;
  logs: DtrDayEntry[];
  template: "CSC48" | "SCHOOL";
  verificationCode: string;
  verificationUrl: string;
  qrDataUrl: string;
  payloadHash: string;
}

function getMonthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function getDaysInMonth(ym: string): number {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

export function generateDtrPdf(payload: DtrExportPayload): Buffer {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const monthLabel = getMonthLabel(payload.month);
  const totalDays = getDaysInMonth(payload.month);
  const logByDay = new Map<number, DtrDayEntry>();

  for (const log of payload.logs) {
    const dayNum = Number(log.date.split("-")[2]);
    if (!Number.isNaN(dayNum)) {
      logByDay.set(dayNum, log);
    }
  }

  const totalRendered = payload.logs
    .filter((l) => l.status !== "REJECTED")
    .reduce((acc, l) => acc + l.renderedMinutes, 0);
  const totalUndertime = payload.logs
    .filter((l) => l.status !== "REJECTED")
    .reduce((acc, l) => acc + l.undertimeMinutes, 0);

  if (payload.template === "CSC48") {
    // Official Civil Service Form No. 48 Layout
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.text("Civil Service Form No. 48", 14, 12);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("DAILY TIME RECORD", 105, 18, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("-----o0o-----", 105, 23, { align: "center" });

    // Student Name Line
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(payload.studentName.toUpperCase(), 105, 30, { align: "center" });
    doc.setLineWidth(0.3);
    doc.line(45, 31.5, 165, 31.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("(Name)", 105, 35, { align: "center" });

    // Meta row
    doc.setFontSize(8.5);
    doc.text(`For the month of:  ${monthLabel}`, 14, 42);
    doc.text(`Student No.: ${payload.studentNumber}`, 130, 42);
    doc.text(`Course / Section:  ${payload.course} (${payload.section})`, 14, 47);
    doc.text(`Host Company:  ${payload.companyName}`, 14, 52);

    const bodyRows: (string | number)[][] = [];
    for (let day = 1; day <= totalDays; day++) {
      const entry = logByDay.get(day);
      if (entry && entry.status !== "REJECTED") {
        const utHrs = Math.floor(entry.undertimeMinutes / 60);
        const utMins = entry.undertimeMinutes % 60;
        bodyRows.push([
          String(day),
          formatTime12h(entry.amIn) || "-",
          formatTime12h(entry.amOut) || "-",
          formatTime12h(entry.pmIn) || "-",
          formatTime12h(entry.pmOut) || "-",
          utHrs > 0 ? String(utHrs) : "",
          utMins > 0 ? String(utMins) : "",
        ]);
      } else {
        bodyRows.push([String(day), "", "", "", "", "", ""]);
      }
    }

    const totalUtHrs = Math.floor(totalUndertime / 60);
    const totalUtMins = totalUndertime % 60;
    bodyRows.push([
      "TOTAL",
      "",
      "",
      "",
      formatMinutesAsHours(totalRendered),
      totalUtHrs > 0 ? String(totalUtHrs) : "0",
      totalUtMins > 0 ? String(totalUtMins) : "0",
    ]);

    autoTable(doc, {
      startY: 56,
      margin: { left: 14, right: 14 },
      theme: "grid",
      styles: {
        fontSize: 7.5,
        cellPadding: 1.2,
        halign: "center",
        valign: "middle",
        lineColor: [71, 85, 105],
        lineWidth: 0.2,
      },
      headStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: "bold",
      },
      head: [
        [
          { content: "Day", rowSpan: 2 },
          { content: "A.M.", colSpan: 2 },
          { content: "P.M.", colSpan: 2 },
          { content: "Undertime", colSpan: 2 },
        ],
        ["Arrival", "Departure", "Arrival", "Departure", "Hours", "Minutes"],
      ],
      body: bodyRows,
      didParseCell: (data) => {
        if (data.row.index === bodyRows.length - 1) {
          data.cell.styles.fontStyle = "bold";
          data.cell.styles.fillColor = [248, 250, 252];
        }
      },
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 235;
    let y = Math.min(finalY + 6, 242);

    doc.setFont("helvetica", "italic");
    doc.setFontSize(7.5);
    doc.text(
      "I certify on my honor that the above is a true and correct report of the hours of work performed, record of which was made daily at the time of arrival and departure from office.",
      14,
      y,
      { maxWidth: 135 }
    );

    // Signatures
    y += 14;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(payload.studentName.toUpperCase(), 45, y, { align: "center" });
    doc.line(18, y + 1.5, 72, y + 1.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("OJT Student Signature", 45, y + 5, { align: "center" });

    // Supervisor signature image if available
    if (payload.supervisorSignatureDataUrl?.startsWith("data:image/")) {
      try {
        doc.addImage(payload.supervisorSignatureDataUrl, "PNG", 92, y - 10, 36, 11);
      } catch {
        // Ignore malformed signature image
      }
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text(payload.supervisorName.toUpperCase(), 110, y, { align: "center" });
    doc.line(82, y + 1.5, 138, y + 1.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.text("Verified by: In-Charge / Supervisor", 110, y + 5, { align: "center" });

    // QR Code Verification Box (Right side)
    if (payload.qrDataUrl?.startsWith("data:image/")) {
      doc.addImage(payload.qrDataUrl, "PNG", 162, y - 16, 28, 28);
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.text("VERIFY DTR", 176, y + 14.5, { align: "center" });
    doc.setFont("courier", "normal");
    doc.setFontSize(6.5);
    doc.text(payload.verificationCode, 176, y + 18, { align: "center" });
  } else {
    // Modern School Summary DTR Template
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 30, "F");

    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("OJT DAILY TIME RECORD & ACTIVITY SUMMARY", 14, 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`${monthLabel}  |  Generated via VeroDTR`, 14, 22);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(9);
    doc.text(`Student: ${payload.studentName} (${payload.studentNumber})`, 14, 38);
    doc.text(`Program: ${payload.course} - ${payload.section}`, 14, 43);
    doc.text(`Host Company: ${payload.companyName}`, 14, 48);
    doc.text(`Supervisor: ${payload.supervisorName}`, 14, 53);

    const cumHours = (payload.cumulativeMinutes / 60).toFixed(1);
    doc.setFont("helvetica", "bold");
    doc.text(`This Month: ${formatMinutesAsHours(totalRendered)}`, 140, 38);
    doc.text(`Cumulative: ${cumHours} / ${payload.requiredHours} hrs`, 140, 43);
    doc.setFont("courier", "normal");
    doc.setFontSize(8);
    doc.text(`Code: ${payload.verificationCode}`, 140, 48);

    const rows = payload.logs
      .filter((l) => l.status !== "REJECTED")
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((l) => [
        l.date,
        `${formatTime12h(l.amIn) || "-"} / ${formatTime12h(l.amOut) || "-"}`,
        `${formatTime12h(l.pmIn) || "-"} / ${formatTime12h(l.pmOut) || "-"}`,
        formatMinutesAsHours(l.renderedMinutes),
        l.status,
        (l.taskNote || "-").slice(0, 75),
      ]);

    autoTable(doc, {
      startY: 59,
      margin: { left: 14, right: 14 },
      theme: "striped",
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255] },
      head: [["Date", "AM In / Out", "PM In / Out", "Rendered", "Status", "Daily Accomplishment"]],
      body: rows.length > 0 ? rows : [["No logs recorded for this month", "-", "-", "0h", "-", "-"]],
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220;
    const footerY = Math.min(finalY + 12, 252);

    if (payload.supervisorSignatureDataUrl?.startsWith("data:image/")) {
      try {
        doc.addImage(payload.supervisorSignatureDataUrl, "PNG", 20, footerY - 10, 38, 12);
      } catch {
        // ignore
      }
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(payload.supervisorName, 14, footerY + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("Company Supervisor Signature", 14, footerY + 9);

    if (payload.qrDataUrl?.startsWith("data:image/")) {
      doc.addImage(payload.qrDataUrl, "PNG", 164, footerY - 12, 28, 28);
    }
    doc.setFont("courier", "normal");
    doc.setFontSize(7);
    doc.text(`SHA256: ${payload.payloadHash.slice(0, 16)}...`, 14, footerY + 16);
  }

  const arrayBuffer = doc.output("arraybuffer");
  return Buffer.from(arrayBuffer);
}
