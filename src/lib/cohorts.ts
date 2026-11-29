export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function generateCohortCode(sectionOrName?: string | null): string {
  const cleaned = (sectionOrName || "OJT")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 6) || "OJT";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${cleaned}-${suffix}`;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseEmailList(raw: string): { valid: string[]; invalid: string[] } {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);

  const unique = Array.from(new Set(tokens));
  const valid: string[] = [];
  const invalid: string[] = [];

  for (const token of unique) {
    if (EMAIL_REGEX.test(token)) {
      valid.push(token);
    } else {
      invalid.push(token);
    }
  }

  return { valid, invalid };
}
