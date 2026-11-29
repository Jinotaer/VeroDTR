import { describe, it, expect } from "vitest";
import { calculateDayMinutes, computeProgressSummary, formatMinutesAsHours } from "@/lib/hours";

describe("OJT hours & completion forecast calculations", () => {
  it("computes standard 8-hour 4-punch AM/PM day with zero undertime", () => {
    const result = calculateDayMinutes({
      amIn: "2026-11-02T08:00:00",
      amOut: "2026-11-02T12:00:00",
      pmIn: "2026-11-02T13:00:00",
      pmOut: "2026-11-02T17:00:00",
    });

    expect(result.renderedMinutes).toBe(480);
    expect(result.undertimeMinutes).toBe(0);
  });

  it("computes undertime when student clocks in late and leaves early", () => {
    const result = calculateDayMinutes({
      amIn: "2026-11-04T08:15:00",
      amOut: "2026-11-04T12:00:00",
      pmIn: "2026-11-04T13:00:00",
      pmOut: "2026-11-04T16:45:00",
    });

    expect(result.renderedMinutes).toBe(450);
    expect(result.undertimeMinutes).toBe(30);
  });

  it("applies automatic 60-min lunch deduction for continuous amIn->pmOut shift > 5 hours", () => {
    const result = calculateDayMinutes({
      amIn: "2026-11-05T08:00:00",
      pmOut: "2026-11-05T17:00:00",
    });

    expect(result.renderedMinutes).toBe(480);
    expect(result.undertimeMinutes).toBe(0);
  });

  it("computes progress summary and projected finish date skipping weekends", () => {
    const logs = [
      { renderedMinutes: 480, status: "APPROVED" },
      { renderedMinutes: 480, status: "APPROVED" },
      { renderedMinutes: 480, status: "PENDING" },
      { renderedMinutes: 480, status: "REJECTED" }, // excluded
    ];

    // 24 rendered hrs out of 40 required hrs => 16 hrs (2 workdays) left
    // Starting Friday 2026-11-06 => +2 business days => Tuesday 2026-11-10
    const summary = computeProgressSummary(logs, 40, new Date("2026-11-06T09:00:00Z"));
    expect(summary.renderedMinutes).toBe(1440);
    expect(summary.approvedMinutes).toBe(960);
    expect(summary.pendingMinutes).toBe(480);
    expect(summary.remainingMinutes).toBe(960);
    expect(summary.completionPercent).toBe(60);
    expect(summary.estimatedWorkDaysLeft).toBe(2);
    expect(summary.projectedFinishDate).toBe("2026-11-10");
  });

  it("formats minutes cleanly", () => {
    expect(formatMinutesAsHours(480)).toBe("8h");
    expect(formatMinutesAsHours(455)).toBe("7h 35m");
  });
});
