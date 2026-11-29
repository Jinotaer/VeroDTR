export type LivePunchAction = "AM_IN" | "AM_OUT" | "PM_IN" | "PM_OUT";

export interface ShiftSchedule {
  scheduleAmIn: string; // HH:mm (24h)
  scheduleAmOut: string;
  schedulePmIn: string;
  schedulePmOut: string;
  scheduleConfigured?: boolean;
}

export const DEFAULT_SHIFT_SCHEDULE: ShiftSchedule = {
  scheduleAmIn: "08:00",
  scheduleAmOut: "12:00",
  schedulePmIn: "13:00",
  schedulePmOut: "17:00",
  scheduleConfigured: false,
};

export const SHIFT_PRESETS: Array<{
  label: string;
  scheduleAmIn: string;
  scheduleAmOut: string;
  schedulePmIn: string;
  schedulePmOut: string;
}> = [
  {
    label: "8:00 AM – 5:00 PM",
    scheduleAmIn: "08:00",
    scheduleAmOut: "12:00",
    schedulePmIn: "13:00",
    schedulePmOut: "17:00",
  },
  {
    label: "9:00 AM – 6:00 PM",
    scheduleAmIn: "09:00",
    scheduleAmOut: "12:00",
    schedulePmIn: "13:00",
    schedulePmOut: "18:00",
  },
  {
    label: "7:30 AM – 4:30 PM",
    scheduleAmIn: "07:30",
    scheduleAmOut: "11:30",
    schedulePmIn: "12:30",
    schedulePmOut: "16:30",
  },
];

const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeToMinutes(hhmm?: string | null): number | null {
  if (typeof hhmm !== "string") return null;
  const m = HHMM_REGEX.exec(hhmm.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function formatMinutesTo12h(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, "0")} ${period}`;
}

export function formatHHMMTo12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  return mins === null ? hhmm : formatMinutesTo12h(mins);
}

export function formatScheduleSummary(schedule: ShiftSchedule): string {
  return `${formatHHMMTo12h(schedule.scheduleAmIn)}–${formatHHMMTo12h(schedule.scheduleAmOut)} · ${formatHHMMTo12h(schedule.schedulePmIn)}–${formatHHMMTo12h(schedule.schedulePmOut)}`;
}

export function validateShiftSchedule(
  schedule: ShiftSchedule
): { valid: true; expectedDailyMinutes: number } | { valid: false; error: string } {
  const amIn = parseTimeToMinutes(schedule.scheduleAmIn);
  const amOut = parseTimeToMinutes(schedule.scheduleAmOut);
  const pmIn = parseTimeToMinutes(schedule.schedulePmIn);
  const pmOut = parseTimeToMinutes(schedule.schedulePmOut);

  if (amIn === null || amOut === null || pmIn === null || pmOut === null) {
    return { valid: false, error: "All shift times must use valid HH:MM format." };
  }
  if (amOut <= amIn) {
    return { valid: false, error: "AM Time Out must be later than AM Time In." };
  }
  if (pmIn < amOut) {
    return { valid: false, error: "PM Time In cannot be earlier than AM Time Out." };
  }
  if (pmOut <= pmIn) {
    return { valid: false, error: "PM Time Out must be later than PM Time In." };
  }

  const expectedDailyMinutes = amOut - amIn + (pmOut - pmIn);
  if (expectedDailyMinutes < 60 || expectedDailyMinutes > 16 * 60) {
    return {
      valid: false,
      error: "Total daily shift hours must be between 1 and 16 hours.",
    };
  }

  return { valid: true, expectedDailyMinutes };
}

export function computeExpectedDailyMinutes(schedule?: ShiftSchedule | null): number {
  if (!schedule) return 480;
  const check = validateShiftSchedule(schedule);
  return check.valid ? check.expectedDailyMinutes : 480;
}

export interface PunchWindowBounds {
  action: LivePunchAction;
  label: string;
  shortLabel: string;
  targetMinutes: number;
  startMinutes: number;
  endMinutes: number;
  targetLabel: string;
  windowStartLabel: string;
  windowEndLabel: string;
}

/**
 * Standard anti-mistake grace buffers:
 * - AM_IN:  60 min before AM In -> 15 min before AM Out
 * - AM_OUT: 30 min before AM Out -> 15 min after PM In
 * - PM_IN:  45 min before PM In -> 15 min before PM Out
 * - PM_OUT: 30 min before PM Out -> 120 min (2 hrs overtime) after PM Out
 */
export function getPunchWindowBounds(
  action: LivePunchAction,
  schedule: ShiftSchedule = DEFAULT_SHIFT_SCHEDULE
): PunchWindowBounds {
  const amIn = parseTimeToMinutes(schedule.scheduleAmIn) ?? 8 * 60;
  const amOut = parseTimeToMinutes(schedule.scheduleAmOut) ?? 12 * 60;
  const pmIn = parseTimeToMinutes(schedule.schedulePmIn) ?? 13 * 60;
  const pmOut = parseTimeToMinutes(schedule.schedulePmOut) ?? 17 * 60;

  const clamp = (m: number) => Math.max(0, Math.min(23 * 60 + 59, m));

  if (action === "AM_IN") {
    const start = clamp(amIn - 60);
    const end = clamp(Math.max(amIn + 15, amOut - 15));
    return {
      action,
      label: "AM Time In",
      shortLabel: "AM In",
      targetMinutes: amIn,
      startMinutes: start,
      endMinutes: end,
      targetLabel: formatMinutesTo12h(amIn),
      windowStartLabel: formatMinutesTo12h(start),
      windowEndLabel: formatMinutesTo12h(end),
    };
  }

  if (action === "AM_OUT") {
    const start = clamp(Math.max(amIn + 15, amOut - 30));
    const end = clamp(pmIn + 15);
    return {
      action,
      label: "AM Time Out",
      shortLabel: "AM Out",
      targetMinutes: amOut,
      startMinutes: start,
      endMinutes: end,
      targetLabel: formatMinutesTo12h(amOut),
      windowStartLabel: formatMinutesTo12h(start),
      windowEndLabel: formatMinutesTo12h(end),
    };
  }

  if (action === "PM_IN") {
    const start = clamp(pmIn - 45);
    const end = clamp(Math.max(pmIn + 15, pmOut - 15));
    return {
      action,
      label: "PM Time In",
      shortLabel: "PM In",
      targetMinutes: pmIn,
      startMinutes: start,
      endMinutes: end,
      targetLabel: formatMinutesTo12h(pmIn),
      windowStartLabel: formatMinutesTo12h(start),
      windowEndLabel: formatMinutesTo12h(end),
    };
  }

  // PM_OUT
  const start = clamp(Math.max(pmIn + 15, pmOut - 30));
  const end = clamp(pmOut + 120);
  return {
    action,
    label: "PM Time Out",
    shortLabel: "PM Out",
    targetMinutes: pmOut,
    startMinutes: start,
    endMinutes: end,
    targetLabel: formatMinutesTo12h(pmOut),
    windowStartLabel: formatMinutesTo12h(start),
    windowEndLabel: formatMinutesTo12h(end),
  };
}

export type PunchWindowState = "COMPLETED" | "OPEN" | "TOO_EARLY" | "WINDOW_CLOSED";

export interface PunchWindowStatus extends PunchWindowBounds {
  state: PunchWindowState;
  reason: string;
}

export interface ExistingDayPunches {
  amIn?: Date | string | null;
  amOut?: Date | string | null;
  pmIn?: Date | string | null;
  pmOut?: Date | string | null;
}

export function getPunchWindowStatus(
  action: LivePunchAction,
  schedule: ShiftSchedule = DEFAULT_SHIFT_SCHEDULE,
  now: Date = new Date(),
  existing?: ExistingDayPunches | null
): PunchWindowStatus {
  const bounds = getPunchWindowBounds(action, schedule);

  const alreadyRecorded =
    (action === "AM_IN" && Boolean(existing?.amIn)) ||
    (action === "AM_OUT" && Boolean(existing?.amOut)) ||
    (action === "PM_IN" && Boolean(existing?.pmIn)) ||
    (action === "PM_OUT" && Boolean(existing?.pmOut));

  if (alreadyRecorded) {
    return {
      ...bounds,
      state: "COMPLETED",
      reason: `${bounds.label} is already recorded. Use Manual Correction if you need an adjustment.`,
    };
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  if (nowMinutes < bounds.startMinutes) {
    return {
      ...bounds,
      state: "TOO_EARLY",
      reason: `${bounds.label} opens at ${bounds.windowStartLabel} (scheduled ${bounds.targetLabel}).`,
    };
  }

  if (nowMinutes > bounds.endMinutes) {
    return {
      ...bounds,
      state: "WINDOW_CLOSED",
      reason: `${bounds.label} window closed at ${bounds.windowEndLabel}. Use Manual Correction if you missed your punch.`,
    };
  }

  return {
    ...bounds,
    state: "OPEN",
    reason: `Open until ${bounds.windowEndLabel}`,
  };
}

const ORDERED_ACTIONS: LivePunchAction[] = ["AM_IN", "AM_OUT", "PM_IN", "PM_OUT"];

export function getAllPunchWindowStatuses(
  schedule: ShiftSchedule = DEFAULT_SHIFT_SCHEDULE,
  now: Date = new Date(),
  existing?: ExistingDayPunches | null
): Record<LivePunchAction, PunchWindowStatus> {
  return {
    AM_IN: getPunchWindowStatus("AM_IN", schedule, now, existing),
    AM_OUT: getPunchWindowStatus("AM_OUT", schedule, now, existing),
    PM_IN: getPunchWindowStatus("PM_IN", schedule, now, existing),
    PM_OUT: getPunchWindowStatus("PM_OUT", schedule, now, existing),
  };
}

/**
 * Returns the currently open Live punch slot for the current time of day,
 * or null if all punches are done or current time is outside all live windows.
 */
export function getActiveLivePunch(
  schedule: ShiftSchedule = DEFAULT_SHIFT_SCHEDULE,
  now: Date = new Date(),
  existing?: ExistingDayPunches | null
): PunchWindowStatus | null {
  for (const action of ORDERED_ACTIONS) {
    const status = getPunchWindowStatus(action, schedule, now, existing);
    if (status.state === "OPEN") {
      return status;
    }
  }
  return null;
}

/**
 * Returns the next upcoming (TOO_EARLY) punch slot for today, if any.
 */
export function getNextUpcomingPunch(
  schedule: ShiftSchedule = DEFAULT_SHIFT_SCHEDULE,
  now: Date = new Date(),
  existing?: ExistingDayPunches | null
): PunchWindowStatus | null {
  for (const action of ORDERED_ACTIONS) {
    const status = getPunchWindowStatus(action, schedule, now, existing);
    if (status.state === "TOO_EARLY") {
      return status;
    }
  }
  return null;
}
