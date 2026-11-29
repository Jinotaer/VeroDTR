import { describe, it, expect } from "vitest";
import {
  DEFAULT_SHIFT_SCHEDULE,
  validateShiftSchedule,
  computeExpectedDailyMinutes,
  getPunchWindowStatus,
  getActiveLivePunch,
  getNextUpcomingPunch,
  formatScheduleSummary,
} from "@/lib/schedule";

function atTime(h: number, m: number): Date {
  return new Date(2026, 10, 29, h, m, 0);
}

describe("Shift schedule validation and punch-window guardrails", () => {
  it("validates chronological AM/PM schedules and computes expected daily minutes", () => {
    const valid = validateShiftSchedule(DEFAULT_SHIFT_SCHEDULE);
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      expect(valid.expectedDailyMinutes).toBe(480);
    }

    const custom = {
      scheduleAmIn: "09:00",
      scheduleAmOut: "12:00",
      schedulePmIn: "13:00",
      schedulePmOut: "18:00",
    };
    expect(computeExpectedDailyMinutes(custom)).toBe(480);
    expect(formatScheduleSummary(custom)).toBe("9:00 AM–12:00 PM · 1:00 PM–6:00 PM");

    // Reversed AM Out before AM In
    expect(
      validateShiftSchedule({
        scheduleAmIn: "10:00",
        scheduleAmOut: "09:00",
        schedulePmIn: "13:00",
        schedulePmOut: "17:00",
      }).valid
    ).toBe(false);

    // PM In before AM Out
    expect(
      validateShiftSchedule({
        scheduleAmIn: "08:00",
        scheduleAmOut: "12:30",
        schedulePmIn: "12:00",
        schedulePmOut: "17:00",
      }).valid
    ).toBe(false);
  });

  it("blocks all live punches at 9:47 PM for a standard 8am-5pm schedule", () => {
    const lateNight = atTime(21, 47);
    expect(getPunchWindowStatus("AM_IN", DEFAULT_SHIFT_SCHEDULE, lateNight).state).toBe(
      "WINDOW_CLOSED"
    );
    expect(getPunchWindowStatus("AM_OUT", DEFAULT_SHIFT_SCHEDULE, lateNight).state).toBe(
      "WINDOW_CLOSED"
    );
    expect(getPunchWindowStatus("PM_IN", DEFAULT_SHIFT_SCHEDULE, lateNight).state).toBe(
      "WINDOW_CLOSED"
    );
    expect(getPunchWindowStatus("PM_OUT", DEFAULT_SHIFT_SCHEDULE, lateNight).state).toBe(
      "WINDOW_CLOSED"
    );
    expect(getActiveLivePunch(DEFAULT_SHIFT_SCHEDULE, lateNight)).toBeNull();
  });

  it("opens only the matching live punch slot at each point of the day", () => {
    // 7:30 AM -> AM_IN is open (60m early buffer from 8:00 AM), AM_OUT is too early
    expect(getPunchWindowStatus("AM_IN", DEFAULT_SHIFT_SCHEDULE, atTime(7, 30)).state).toBe("OPEN");
    expect(getPunchWindowStatus("AM_OUT", DEFAULT_SHIFT_SCHEDULE, atTime(7, 30)).state).toBe(
      "TOO_EARLY"
    );
    expect(getActiveLivePunch(DEFAULT_SHIFT_SCHEDULE, atTime(7, 30))?.action).toBe("AM_IN");

    // 11:45 AM with AM_IN done -> AM_OUT is open (30m early buffer from 12:00 PM)
    const morningDone = { amIn: atTime(8, 0) };
    expect(
      getActiveLivePunch(DEFAULT_SHIFT_SCHEDULE, atTime(11, 45), morningDone)?.action
    ).toBe("AM_OUT");

    // 12:30 PM with AM done -> PM_IN is open (45m early buffer from 1:00 PM)
    const amDone = { amIn: atTime(8, 0), amOut: atTime(12, 0) };
    expect(getActiveLivePunch(DEFAULT_SHIFT_SCHEDULE, atTime(12, 30), amDone)?.action).toBe(
      "PM_IN"
    );

    // 6:30 PM (1.5h overtime) with PM_IN done -> PM_OUT is still open (up to 2h overtime = 7:00 PM)
    const pmInDone = { amIn: atTime(8, 0), amOut: atTime(12, 0), pmIn: atTime(13, 0) };
    expect(getActiveLivePunch(DEFAULT_SHIFT_SCHEDULE, atTime(18, 30), pmInDone)?.action).toBe(
      "PM_OUT"
    );

    // 9:00 AM with AM_IN done -> no open punch yet, next upcoming is AM_OUT (opens at 11:30 AM)
    expect(getActiveLivePunch(DEFAULT_SHIFT_SCHEDULE, atTime(9, 0), morningDone)).toBeNull();
    expect(getNextUpcomingPunch(DEFAULT_SHIFT_SCHEDULE, atTime(9, 0), morningDone)?.action).toBe(
      "AM_OUT"
    );
  });
});
