export interface DayPunchTimes {
  amIn?: Date | string | null;
  amOut?: Date | string | null;
  pmIn?: Date | string | null;
  pmOut?: Date | string | null;
}

export interface DayDurationResult {
  renderedMinutes: number;
  undertimeMinutes: number;
}

function toDate(val?: Date | string | null): Date | null {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

function diffMinutes(start: Date | null, end: Date | null): number {
  if (!start || !end) return 0;
  const ms = end.getTime() - start.getTime();
  if (ms <= 0) return 0;
  return Math.round(ms / 60000);
}

/**
 * Calculates rendered minutes and undertime minutes for a single OJT day.
 * Supports:
 * - Standard 4-punch AM/PM sessions (amIn -> amOut, pmIn -> pmOut)
 * - Continuous shift fallback (amIn -> pmOut with automatic 60-min lunch deduction if > 5 hrs)
 */
export function calculateDayMinutes(
  punches: DayPunchTimes,
  standardDailyMinutes = 480
): DayDurationResult {
  const amIn = toDate(punches.amIn);
  const amOut = toDate(punches.amOut);
  const pmIn = toDate(punches.pmIn);
  const pmOut = toDate(punches.pmOut);

  let renderedMinutes = 0;

  if ((amIn && amOut) || (pmIn && pmOut)) {
    renderedMinutes += diffMinutes(amIn, amOut);
    renderedMinutes += diffMinutes(pmIn, pmOut);
  } else if (amIn && pmOut) {
    const gross = diffMinutes(amIn, pmOut);
    // Deduct standard 60-min lunch break when continuous shift exceeds 5 hours
    renderedMinutes = gross > 300 ? gross - 60 : gross;
  }

  if (renderedMinutes <= 0) {
    return { renderedMinutes: 0, undertimeMinutes: 0 };
  }

  const undertimeMinutes = Math.max(0, standardDailyMinutes - renderedMinutes);
  return { renderedMinutes, undertimeMinutes };
}

export function formatMinutesAsHours(totalMinutes: number): string {
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function formatTime12h(val?: Date | string | null): string {
  const d = toDate(val);
  if (!d) return "";
  return d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export interface ProgressSummary {
  requiredHours: number;
  requiredMinutes: number;
  renderedMinutes: number;
  approvedMinutes: number;
  pendingMinutes: number;
  remainingMinutes: number;
  completionPercent: number;
  daysLogged: number;
  averageDailyMinutes: number;
  estimatedWorkDaysLeft: number;
  projectedFinishDate: string | null; // YYYY-MM-DD
}

export function addBusinessDays(startDate: Date, businessDays: number): Date {
  const result = new Date(startDate);
  let added = 0;
  while (added < businessDays) {
    result.setDate(result.getDate() + 1);
    const day = result.getDay();
    if (day !== 0 && day !== 6) {
      added++;
    }
  }
  return result;
}

export function computeProgressSummary(
  logs: Array<{ renderedMinutes: number; status: string }>,
  requiredHours: number,
  referenceDate: Date = new Date()
): ProgressSummary {
  const safeRequiredHours = Math.max(0, requiredHours);
  const requiredMinutes = safeRequiredHours * 60;
  const activeLogs = logs.filter((l) => l.status !== "REJECTED");
  const renderedMinutes = activeLogs.reduce((acc, l) => acc + l.renderedMinutes, 0);
  const approvedMinutes = activeLogs
    .filter((l) => l.status === "APPROVED")
    .reduce((acc, l) => acc + l.renderedMinutes, 0);
  const pendingMinutes = activeLogs
    .filter((l) => l.status === "PENDING")
    .reduce((acc, l) => acc + l.renderedMinutes, 0);

  const remainingMinutes =
    requiredMinutes > 0 ? Math.max(0, requiredMinutes - renderedMinutes) : 0;
  const completionPercent =
    requiredMinutes > 0
      ? Math.min(100, Math.round((renderedMinutes / requiredMinutes) * 1000) / 10)
      : 0;

  const completedDays = activeLogs.filter((l) => l.renderedMinutes > 0);
  const daysLogged = completedDays.length;
  const averageDailyMinutes =
    daysLogged > 0 ? Math.round(renderedMinutes / daysLogged) : 0;

  const estimatedWorkDaysLeft =
    requiredMinutes === 0 || remainingMinutes === 0 || daysLogged === 0
      ? 0
      : Math.ceil(remainingMinutes / Math.max(60, averageDailyMinutes));

  let projectedFinishDate: string | null = null;
  if (requiredMinutes > 0 && daysLogged > 0) {
    if (remainingMinutes === 0) {
      projectedFinishDate = referenceDate.toISOString().slice(0, 10);
    } else {
      const finish = addBusinessDays(referenceDate, estimatedWorkDaysLeft);
      projectedFinishDate = finish.toISOString().slice(0, 10);
    }
  }

  return {
    requiredHours: safeRequiredHours,
    requiredMinutes,
    approvedMinutes,
    pendingMinutes,
    renderedMinutes,
    remainingMinutes,
    completionPercent,
    daysLogged,
    averageDailyMinutes,
    estimatedWorkDaysLeft,
    projectedFinishDate,
  };
}
