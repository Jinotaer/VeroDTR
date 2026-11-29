import { describe, it, expect } from "vitest";
import { generateCohortCode, normalizeInviteCode, parseEmailList } from "@/lib/cohorts";

describe("OJT Cohort invite helpers", () => {
  it("generates uppercase cohort invite codes with section prefix", () => {
    const code = generateCohortCode("BSIT 4-1");
    expect(code).toMatch(/^BSIT41-[A-Z0-9]{4}$/);
  });

  it("normalizes user-entered invite codes cleanly", () => {
    expect(normalizeInviteCode("  bsit41-vero  ")).toBe("BSIT41-VERO");
  });

  it("parses comma, space, and newline-separated email lists and deduplicates", () => {
    const raw = `
      Alice@School.edu, bob@school.edu;
      alice@school.edu   not-an-email
      carol@ojt.edu
    `;
    const result = parseEmailList(raw);
    expect(result.valid).toEqual(["alice@school.edu", "bob@school.edu", "carol@ojt.edu"]);
    expect(result.invalid).toEqual(["not-an-email"]);
  });
});
