import { describe, it, expect } from "vitest";
import { computeStudentActivityState, isPastDue } from "@/lib/activities";

describe("Google Classroom Activity state transitions", () => {
  const now = new Date("2026-11-29T12:00:00Z");

  it("marks upcoming unsubmitted activity as ASSIGNED", () => {
    const state = computeStudentActivityState(
      { dueDate: "2026-12-05T23:59:00Z", status: "OPEN" },
      null,
      now
    );
    expect(state).toBe("ASSIGNED");
  });

  it("marks overdue unsubmitted activity as MISSING", () => {
    const state = computeStudentActivityState(
      { dueDate: "2026-11-20T23:59:00Z", status: "OPEN" },
      null,
      now
    );
    expect(state).toBe("MISSING");
    expect(isPastDue("2026-11-20T23:59:00Z", now)).toBe(true);
  });

  it("distinguishes TURNED_IN, LATE, GRADED, and NEEDS_REVISION", () => {
    expect(
      computeStudentActivityState(
        { dueDate: "2026-12-05T23:59:00Z", status: "OPEN" },
        { status: "SUBMITTED", isLate: false },
        now
      )
    ).toBe("TURNED_IN");

    expect(
      computeStudentActivityState(
        { dueDate: "2026-11-20T23:59:00Z", status: "OPEN" },
        { status: "SUBMITTED", isLate: true },
        now
      )
    ).toBe("LATE");

    expect(
      computeStudentActivityState(
        { dueDate: "2026-12-05T23:59:00Z", status: "OPEN" },
        { status: "APPROVED", isLate: false },
        now
      )
    ).toBe("GRADED");

    expect(
      computeStudentActivityState(
        { dueDate: "2026-12-05T23:59:00Z", status: "OPEN" },
        { status: "NEEDS_REVISION", isLate: false },
        now
      )
    ).toBe("NEEDS_REVISION");
  });
});
