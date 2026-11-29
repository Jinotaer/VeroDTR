import { describe, it, expect } from "vitest";
import { generateDtrPdf } from "@/lib/dtr-pdf";
import { generateDtrExcel } from "@/lib/dtr-excel";
import { generateQrDataUrl } from "@/lib/verification";

describe("DTR PDF & Excel export engines", () => {
  async function makePayload(template: "CSC48" | "SCHOOL") {
    const qrDataUrl = await generateQrDataUrl("http://localhost:3000/verify/DTR-2026-TEST1234");
    return {
      studentName: "Juan Dela Cruz",
      studentNumber: "2023-00412-MN-0",
      course: "BS Information Technology",
      section: "BSIT 4-1",
      companyName: "Acme Tech Solutions Inc.",
      companyAddress: "Makati City",
      supervisorName: "Engr. Marco Villanueva",
      supervisorSignatureDataUrl: null,
      month: "2026-11",
      requiredHours: 500,
      cumulativeMinutes: 3840,
      logs: [
        {
          date: "2026-11-02",
          amIn: new Date("2026-11-02T08:00:00"),
          amOut: new Date("2026-11-02T12:00:00"),
          pmIn: new Date("2026-11-02T13:00:00"),
          pmOut: new Date("2026-11-02T17:00:00"),
          renderedMinutes: 480,
          undertimeMinutes: 0,
          taskNote: "Onboarding and environment setup",
          status: "APPROVED",
        },
      ],
      template,
      verificationCode: "DTR-2026-TEST1234",
      verificationUrl: "http://localhost:3000/verify/DTR-2026-TEST1234",
      qrDataUrl,
      payloadHash: "a".repeat(64),
    };
  }

  it("generates a valid CSC Form 48 PDF buffer", async () => {
    const payload = await makePayload("CSC48");
    const pdfBuffer = generateDtrPdf(payload);
    expect(pdfBuffer.length).toBeGreaterThan(1000);
    expect(pdfBuffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });

  it("generates a valid School Summary PDF buffer", async () => {
    const payload = await makePayload("SCHOOL");
    const pdfBuffer = generateDtrPdf(payload);
    expect(pdfBuffer.length).toBeGreaterThan(1000);
    expect(pdfBuffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });

  it("generates a valid Excel (.xlsx) ZIP buffer", async () => {
    const payload = await makePayload("CSC48");
    const xlsxBuffer = await generateDtrExcel(payload);
    expect(xlsxBuffer.length).toBeGreaterThan(2000);
    // XLSX is a ZIP archive starting with PK\x03\x04
    expect(xlsxBuffer[0]).toBe(0x50);
    expect(xlsxBuffer[1]).toBe(0x4b);
  });
});
