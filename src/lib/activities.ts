export type StudentSubmissionState =
  | "ASSIGNED"
  | "MISSING"
  | "TURNED_IN"
  | "LATE"
  | "GRADED"
  | "NEEDS_REVISION";

export function computeStudentActivityState(
  activity: { dueDate: Date | string | null; status: string },
  submission: { status: string; isLate: boolean } | null | undefined,
  now: Date = new Date()
): StudentSubmissionState {
  if (submission) {
    if (submission.status === "APPROVED") return "GRADED";
    if (submission.status === "NEEDS_REVISION") return "NEEDS_REVISION";
    return submission.isLate ? "LATE" : "TURNED_IN";
  }

  if (activity.dueDate) {
    const due = activity.dueDate instanceof Date ? activity.dueDate : new Date(activity.dueDate);
    if (!Number.isNaN(due.getTime()) && now.getTime() > due.getTime()) {
      return "MISSING";
    }
  }

  return "ASSIGNED";
}

export function isPastDue(dueDate: Date | string | null, now: Date = new Date()): boolean {
  if (!dueDate) return false;
  const due = dueDate instanceof Date ? dueDate : new Date(dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return now.getTime() > due.getTime();
}
