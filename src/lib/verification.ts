import crypto from "crypto";
import QRCode from "qrcode";

export interface DtrHashRecord {
  date: string;
  amIn: string | null;
  amOut: string | null;
  pmIn: string | null;
  pmOut: string | null;
  renderedMinutes: number;
  undertimeMinutes: number;
  status: string;
}

export function computeDtrPayloadHash(
  studentNumber: string,
  month: string,
  records: DtrHashRecord[]
): string {
  const normalized = [...records]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({
      date: r.date,
      amIn: r.amIn,
      amOut: r.amOut,
      pmIn: r.pmIn,
      pmOut: r.pmOut,
      renderedMinutes: r.renderedMinutes,
      undertimeMinutes: r.undertimeMinutes,
      status: r.status,
    }));

  const canonical = JSON.stringify({
    studentNumber,
    month,
    records: normalized,
  });

  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export function generateVerificationCode(month: string): string {
  const year = month.slice(0, 4);
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `DTR-${year}-${rand}`;
}

export async function generateQrDataUrl(verificationUrl: string): Promise<string> {
  return QRCode.toDataURL(verificationUrl, {
    width: 180,
    margin: 1,
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });
}
