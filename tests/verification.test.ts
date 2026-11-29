import { describe, it, expect } from "vitest";
import { computeDtrPayloadHash, generateQrDataUrl, generateVerificationCode } from "@/lib/verification";

describe("DTR SHA-256 verification & QR generation", () => {
  const sampleRecords = [
    {
      date: "2026-11-02",
      amIn: "2026-11-02T00:00:00.000Z",
      amOut: "2026-11-02T04:00:00.000Z",
      pmIn: "2026-11-02T05:00:00.000Z",
      pmOut: "2026-11-02T09:00:00.000Z",
      renderedMinutes: 480,
      undertimeMinutes: 0,
      status: "APPROVED",
    },
  ];

  it("produces deterministic SHA-256 hashes and detects tampering", () => {
    const hash1 = computeDtrPayloadHash("2023-00412-MN-0", "2026-11", sampleRecords);
    const hash2 = computeDtrPayloadHash("2023-00412-MN-0", "2026-11", [...sampleRecords]);
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);

    const tampered = [{ ...sampleRecords[0], renderedMinutes: 540 }];
    const tamperedHash = computeDtrPayloadHash("2023-00412-MN-0", "2026-11", tampered);
    expect(tamperedHash).not.toBe(hash1);
  });

  it("generates formatted verification code and PNG QR code Data URL", async () => {
    const code = generateVerificationCode("2026-11");
    expect(code).toMatch(/^DTR-2026-[0-9A-F]{8}$/);

    const qr = await generateQrDataUrl(`http://localhost:3000/verify/${code}`);
    expect(qr.startsWith("data:image/png;base64,")).toBe(true);
  });
});
