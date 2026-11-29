"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  ClipboardList,
  Calendar,
  Eye,
  Download,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Lock,
  Unlock,
  Search,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ActivitySummary {
  id: string;
  title: string;
  instructions: string | null;
  topic: string;
  reportType: string;
  weekNumber: number | null;
  points: number;
  dueDate: string | null;
  allowLateSubmissions: boolean;
  status: string;
  createdByName: string;
  cohortId?: string | null;
  cohortName?: string;
  createdAt: string;
  turnedInCount: number;
  gradedCount: number;
  lateCount: number;
  totalStudents: number;
}

interface RosterRow {
  studentId: string;
  fullName: string;
  email: string;
  studentNumber: string;
  course: string;
  section: string;
  companyName: string;
  state: "ASSIGNED" | "MISSING" | "TURNED_IN" | "LATE" | "GRADED" | "NEEDS_REVISION";
  submission: {
    id: string;
    fileName: string;
    fileSize: number;
    summary: string | null;
    status: string;
    isLate: boolean;
    grade: number | null;
    feedback: string | null;
    turnedInAt: string;
  } | null;
}

function fmtDue(iso: string | null) {
  if (!iso) return "No due date";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function StatePill({ state }: { state: RosterRow["state"] }) {
  const map: Record<RosterRow["state"], { label: string; bg: string; dot: string }> = {
    GRADED: { label: "Graded", bg: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    TURNED_IN: { label: "Turned in", bg: "bg-indigo-50 text-indigo-700", dot: "bg-indigo-500" },
    LATE: { label: "Turned in late", bg: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
    NEEDS_REVISION: { label: "Revision", bg: "bg-rose-50 text-rose-700", dot: "bg-rose-500" },
    MISSING: { label: "Missing", bg: "bg-rose-50 text-rose-700", dot: "bg-rose-500" },
    ASSIGNED: { label: "Assigned", bg: "bg-neutral-100 text-neutral-600", dot: "bg-neutral-400" },
  };
  const s = map[state] || map.ASSIGNED;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${s.bg}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

export function CoordinatorActivitiesList() {
  const [activities, setActivities] = useState<ActivitySummary[]>([]);
  const [filter, setFilter] = useState<"ALL" | "OPEN" | "CLOSED">("ALL");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [cohorts, setCohorts] = useState<Array<{ id: string; name: string; section: string }>>([]);
  const [form, setForm] = useState({
    title: "",
    topic: "Weekly Reports",
    reportType: "WEEKLY" as "WEEKLY" | "MIDTERM" | "FINAL" | "GENERAL",
    weekNumber: "4",
    points: "100",
    dueDate: "",
    instructions: "",
    allowLateSubmissions: true,
    cohortId: "ALL",
  });

  const loadActivities = useCallback(async () => {
    const [actRes, cohRes] = await Promise.all([
      fetch("/api/activities", { cache: "no-store" }),
      fetch("/api/cohorts", { cache: "no-store" }),
    ]);
    if (actRes.ok) {
      setActivities((await actRes.json()).activities || []);
    }
    if (cohRes.ok) {
      setCohorts((await cohRes.json()).cohorts || []);
    }
  }, []);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          topic: form.topic,
          reportType: form.reportType,
          weekNumber: form.reportType === "WEEKLY" && form.weekNumber ? Number(form.weekNumber) : null,
          points: Number(form.points) || 100,
          dueDate: form.dueDate ? `${form.dueDate}T23:59:00` : null,
          instructions: form.instructions,
          allowLateSubmissions: form.allowLateSubmissions,
          cohortId: form.cohortId === "ALL" ? null : form.cohortId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Failed to post activity." });
      } else {
        setNotice({
          type: "ok",
          text: `Submission bin posted! ${data.notifiedStudentsCount} student${data.notifiedStudentsCount === 1 ? "" : "s"} notified.`,
        });
        setCreateOpen(false);
        setForm({
          title: "",
          topic: "Weekly Reports",
          reportType: "WEEKLY",
          weekNumber: "",
          points: "100",
          dueDate: "",
          instructions: "",
          allowLateSubmissions: true,
          cohortId: "ALL",
        });
        await loadActivities();
      }
    } finally {
      setSaving(false);
    }
  }

  const q = search.trim().toLowerCase();
  const filtered = activities.filter((a) => {
    if (filter !== "ALL" && a.status !== filter) return false;
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.topic.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-sm flex items-center gap-2 ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notice.type === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
            Narrative Reports
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Create narrative report submission bins with due dates. Students are notified automatically when you post.
          </p>
        </div>

        <Button onClick={() => setCreateOpen(true)} className="h-9 rounded-lg px-4 shrink-0">
          <Plus className="w-4 h-4" />
          Create Submission Bin
        </Button>
      </div>

      {/* Balanced Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          className="inline-flex items-center gap-1 rounded-xl bg-neutral-100/90 p-1 border border-neutral-200/70 self-start"
        >
          {(
            [
              { id: "ALL", label: "All", count: activities.length },
              { id: "OPEN", label: "Open", count: activities.filter((a) => a.status === "OPEN").length },
              { id: "CLOSED", label: "Closed", count: activities.filter((a) => a.status === "CLOSED").length },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium transition-all ${
                  active
                    ? "bg-white text-neutral-950 shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-neutral-900/5"
                    : "text-neutral-600 hover:text-neutral-950"
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[11px] tabular-nums text-neutral-500">{tab.count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activities or topics..."
            className="w-full h-10 pl-9 pr-8 rounded-xl border border-neutral-200 bg-white text-[13px] text-neutral-900 placeholder:text-neutral-500 hover:border-neutral-300 focus:outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-400 hover:text-neutral-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Activities Table */}
      <Card className="overflow-hidden border-neutral-200/80 shadow-none">
        <Table>
          <TableHeader>
            <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
              <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                Activity
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Topic
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Due Date
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Turned In
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Status
              </TableHead>
              <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Submissions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-neutral-100">
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-2 text-neutral-500">
                    <ClipboardList className="w-8 h-8 text-neutral-300" />
                    <p className="text-sm font-medium text-neutral-900">No activities found</p>
                    <p className="text-xs">
                      Click <strong>Create Activity</strong> to post your first OJT submission task.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((a) => (
                <TableRow key={a.id} className="hover:bg-neutral-50/70 transition-colors">
                  <TableCell className="py-4 pl-5 max-w-md">
                    <Link
                      href={`/coordinator/reports/bin/${a.id}`}
                      className="font-medium text-neutral-900 text-sm hover:underline"
                    >
                      {a.title}
                    </Link>
                    {a.instructions && (
                      <p className="text-xs text-neutral-400 mt-0.5 line-clamp-1">
                        {a.instructions}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="py-4 text-xs text-neutral-600 whitespace-nowrap">
                    {a.topic}
                  </TableCell>
                  <TableCell className="py-4 text-xs tabular-nums text-neutral-600 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                      {fmtDue(a.dueDate)}
                    </span>
                  </TableCell>
                  <TableCell className="py-4 whitespace-nowrap tabular-nums">
                    <span className="text-sm font-semibold text-neutral-900">
                      {a.turnedInCount}
                    </span>
                    <span className="text-xs text-neutral-400"> / {a.totalStudents}</span>
                    {a.gradedCount > 0 && (
                      <span className="ml-2 text-[11px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md font-medium">
                        {a.gradedCount} graded
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="py-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                        a.status === "OPEN"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          a.status === "OPEN" ? "bg-emerald-500" : "bg-neutral-400"
                        }`}
                      />
                      {a.status === "OPEN" ? "Open" : "Closed"}
                    </span>
                  </TableCell>
                  <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                      className="h-8 rounded-lg border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                    >
                      <Link href={`/coordinator/reports/bin/${a.id}`}>
                        <Eye className="w-3.5 h-3.5" />
                        View Submissions
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Create Activity Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-base font-semibold text-neutral-950">
              Create Narrative Report Submission Bin
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-500">
              All enrolled OJT students will receive an instant notification when you post this submission bin.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="act-cohort" className="text-xs font-medium text-neutral-700">
                Target OJT Cohort
              </Label>
              <select
                id="act-cohort"
                value={form.cohortId}
                onChange={(e) => setForm({ ...form, cohortId: e.target.value })}
                className="flex h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 text-sm text-neutral-800 focus:bg-white focus:outline-none focus:border-blue-600"
              >
                <option value="ALL">All My Department Cohorts</option>
                {cohorts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.section})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="act-title" className="text-xs font-medium text-neutral-700">
                Title
              </Label>
              <Input
                id="act-title"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Week 4 Narrative & Accomplishment Report"
                className="h-10 rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white shadow-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="act-topic" className="text-xs font-medium text-neutral-700">
                  Topic
                </Label>
                <Input
                  id="act-topic"
                  value={form.topic}
                  onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  placeholder="Weekly Reports"
                  className="h-10 rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white shadow-none"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="act-type" className="text-xs font-medium text-neutral-700">
                  Category
                </Label>
                <select
                  id="act-type"
                  value={form.reportType}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      reportType: e.target.value as "WEEKLY" | "MIDTERM" | "FINAL" | "GENERAL",
                    })
                  }
                  className="flex h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50/50 px-3 text-sm text-neutral-800 focus:bg-white focus:outline-none focus:border-neutral-900"
                >
                  <option value="WEEKLY">Weekly Report</option>
                  <option value="MIDTERM">Midterm</option>
                  <option value="FINAL">Final Report</option>
                  <option value="GENERAL">General Activity</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="act-due" className="text-xs font-medium text-neutral-700">
                  Due Date <span className="text-neutral-400 font-normal">(optional)</span>
                </Label>
                <Input
                  id="act-due"
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                  className="h-10 rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white shadow-none"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="act-points" className="text-xs font-medium text-neutral-700">
                  Points
                </Label>
                <Input
                  id="act-points"
                  type="number"
                  min={0}
                  max={1000}
                  value={form.points}
                  onChange={(e) => setForm({ ...form, points: e.target.value })}
                  className="h-10 rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white shadow-none tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="act-instructions" className="text-xs font-medium text-neutral-700">
                Instructions
              </Label>
              <Textarea
                id="act-instructions"
                rows={3}
                value={form.instructions}
                onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                placeholder="Describe what students need to attach and submit..."
                className="resize-none rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white shadow-none"
              />
            </div>

            <label className="flex items-center gap-2.5 text-xs text-neutral-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.allowLateSubmissions}
                onChange={(e) => setForm({ ...form, allowLateSubmissions: e.target.checked })}
                className="rounded border-neutral-300"
              />
              <span>Allow late submissions after the due date (flagged as Turned in late)</span>
            </label>

            <Button
              type="submit"
              disabled={saving}
              className="w-full h-10 rounded-xl"
            >
              {saving ? "Posting & notifying students..." : "Post Activity"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function CoordinatorActivityDetail({ activityId }: { activityId: string }) {
  const [activity, setActivity] = useState<{
    id: string;
    title: string;
    instructions: string | null;
    topic: string;
    points: number;
    dueDate: string | null;
    allowLateSubmissions: boolean;
    status: string;
    createdByName: string;
    createdAt: string;
  } | null>(null);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [rosterFilter, setRosterFilter] = useState<"ALL" | "TURNED_IN" | "PENDING" | "GRADED">("ALL");
  const [rosterSearch, setRosterSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  const loadDetail = useCallback(async () => {
    const res = await fetch(`/api/activities/${activityId}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setActivity(data.activity);
      setRoster(data.roster || []);
    }
    setLoading(false);
  }, [activityId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function toggleStatus() {
    if (!activity) return;
    setToggling(true);
    try {
      const next = activity.status === "OPEN" ? "CLOSED" : "OPEN";
      const res = await fetch(`/api/activities/${activity.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (res.ok) await loadDetail();
    } finally {
      setToggling(false);
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-xs text-neutral-400">Loading submission bin...</div>;
  }
  if (!activity) {
    return <div className="py-16 text-center text-sm text-neutral-500">Submission bin not found.</div>;
  }

  const turnedInCount = roster.filter(
    (r) => r.state === "TURNED_IN" || r.state === "LATE" || r.state === "NEEDS_REVISION"
  ).length;
  const gradedCount = roster.filter((r) => r.state === "GRADED").length;
  const assignedCount = roster.filter(
    (r) => r.state === "ASSIGNED" || r.state === "MISSING"
  ).length;

  const q = rosterSearch.trim().toLowerCase();
  const filteredRoster = roster.filter((row) => {
    if (
      rosterFilter === "TURNED_IN" &&
      !["TURNED_IN", "LATE", "NEEDS_REVISION"].includes(row.state)
    )
      return false;
    if (rosterFilter === "PENDING" && !["ASSIGNED", "MISSING"].includes(row.state))
      return false;
    if (rosterFilter === "GRADED" && row.state !== "GRADED") return false;
    if (!q) return true;
    return (
      row.fullName.toLowerCase().includes(q) ||
      row.studentNumber.toLowerCase().includes(q) ||
      row.companyName.toLowerCase().includes(q)
    );
  });

  function initialsOf(name: string) {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
  }

  return (
    <div className="space-y-6">
      {/* Top Header + Integrated Google Classroom Metric Strip */}
      <div className="space-y-4">
        <Link
          href="/coordinator/reports"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Narrative Reports
        </Link>

        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 pb-5 border-b border-neutral-200/80">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-950">
                {activity.title}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                  activity.status === "OPEN"
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-neutral-100 text-neutral-600"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    activity.status === "OPEN" ? "bg-emerald-500" : "bg-neutral-400"
                  }`}
                />
                {activity.status === "OPEN" ? "Accepting submissions" : "Closed"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
              <span>{activity.topic}</span>
              <span>&middot;</span>
              <span className="font-medium text-neutral-700 tabular-nums">
                {activity.points} pts
              </span>
              <span>&middot;</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                Due {fmtDue(activity.dueDate)}
              </span>
            </div>
            {activity.instructions && (
              <p className="text-sm text-neutral-600 pt-1 max-w-2xl leading-relaxed">
                {activity.instructions}
              </p>
            )}
          </div>

          {/* Right: Classroom-style Big Metric Strip + Close Button */}
          <div className="flex flex-wrap items-center gap-5 shrink-0">
            <div className="inline-flex items-center divide-x divide-neutral-200 rounded-2xl border border-neutral-200/80 bg-neutral-50/60 px-2 py-2.5">
              <div className="px-4 text-center">
                <div className="text-2xl font-semibold tabular-nums text-neutral-950 leading-none">
                  {turnedInCount}
                </div>
                <div className="text-[11px] font-medium text-neutral-500 mt-1">Turned in</div>
              </div>
              <div className="px-4 text-center">
                <div className="text-2xl font-semibold tabular-nums text-neutral-950 leading-none">
                  {assignedCount}
                </div>
                <div className="text-[11px] font-medium text-neutral-500 mt-1">Assigned</div>
              </div>
              <div className="px-4 text-center">
                <div className="text-2xl font-semibold tabular-nums text-emerald-700 leading-none">
                  {gradedCount}
                </div>
                <div className="text-[11px] font-medium text-neutral-500 mt-1">Graded</div>
              </div>
            </div>

            <Button
              variant="outline"
              disabled={toggling}
              onClick={toggleStatus}
              className="h-10 rounded-xl border-neutral-200 text-neutral-800 hover:bg-neutral-50"
            >
              {activity.status === "OPEN" ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  Close Submissions
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  Reopen Bin
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Balanced Roster Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter student submissions"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-neutral-100/90 p-1 border border-neutral-200/70 self-start"
        >
          {(
            [
              { id: "ALL", label: "All students", count: roster.length },
              { id: "TURNED_IN", label: "Turned in", count: turnedInCount },
              { id: "PENDING", label: "Assigned", count: assignedCount },
              { id: "GRADED", label: "Graded", count: gradedCount },
            ] as const
          ).map((tab) => {
            const active = rosterFilter === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setRosterFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium transition-all ${
                  active
                    ? "bg-white text-neutral-950 shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-neutral-900/5"
                    : "text-neutral-600 hover:text-neutral-950 hover:bg-white/50"
                }`}
              >
                {tab.id === "TURNED_IN" && tab.count > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                )}
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                    active ? "bg-neutral-100 text-neutral-800 font-semibold" : "text-neutral-500"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={rosterSearch}
            onChange={(e) => setRosterSearch(e.target.value)}
            placeholder="Search student or company..."
            aria-label="Search students"
            className="w-full h-10 pl-9 pr-8 rounded-xl border border-neutral-200 bg-white text-[13px] text-neutral-900 placeholder:text-neutral-500 hover:border-neutral-300 focus:outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 transition"
          />
          {rosterSearch && (
            <button
              type="button"
              onClick={() => setRosterSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-400 hover:text-neutral-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Student Work Table */}
      <Card className="overflow-hidden border-neutral-200/80 shadow-none">
        <Table>
          <TableHeader>
            <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
              <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                Student
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                Attachment
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Grade
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Status
              </TableHead>
              <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-neutral-100">
            {filteredRoster.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-14 text-center text-xs text-neutral-500">
                  No students match your current filter.
                </TableCell>
              </TableRow>
            ) : (
              filteredRoster.map((row) => {
                const ext = row.submission?.fileName.split(".").pop()?.toUpperCase() || "FILE";
                return (
                  <TableRow key={row.studentId} className="hover:bg-neutral-50/70 transition-colors">
                    <TableCell className="py-4 pl-5 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <span className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold flex items-center justify-center shrink-0">
                          {initialsOf(row.fullName)}
                        </span>
                        <div>
                          <div className="font-medium text-neutral-900 text-sm">{row.fullName}</div>
                          <div className="text-[11px] text-neutral-400">
                            <span className="font-mono">{row.studentNumber}</span> &middot;{" "}
                            {row.companyName}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-4 max-w-xs">
                      {row.submission ? (
                        <div className="inline-flex items-center gap-2 max-w-full px-2.5 py-1.5 rounded-lg border border-neutral-200/80 bg-white">
                          <span className="px-1.5 py-0.5 rounded bg-neutral-100 text-[10px] font-semibold text-neutral-600 shrink-0">
                            {ext}
                          </span>
                          <span className="text-xs font-medium text-neutral-800 truncate">
                            {row.submission.fileName}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-400">No file attached</span>
                      )}
                    </TableCell>
                    <TableCell className="py-4 text-xs tabular-nums whitespace-nowrap">
                      {row.submission?.grade !== null && row.submission?.grade !== undefined ? (
                        <span className="font-semibold text-neutral-900">
                          {row.submission.grade}
                          <span className="text-neutral-400 font-normal">/{activity.points}</span>
                        </span>
                      ) : (
                        <span className="text-neutral-300">—</span>
                      )}
                    </TableCell>
                    <TableCell className="py-4 whitespace-nowrap">
                      <StatePill state={row.state} />
                    </TableCell>
                    <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                      {row.submission ? (
                        <div className="inline-flex items-center gap-2">
                          <Button size="sm" asChild className="h-8 rounded-lg px-3">
                            <Link href={`/coordinator/reports/${row.submission.id}`}>
                              <Eye className="w-3.5 h-3.5" />
                              Review
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-8 rounded-lg px-2.5 border-neutral-200 text-neutral-600 hover:text-neutral-900"
                          >
                            <a href={`/api/reports/${row.submission.id}/download`} title="Download file">
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-neutral-400">Not submitted</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}
