"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  ClipboardList,
  Download,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Search,
  X,
  ArrowRight,
  Lock,
  User,
  MessageSquare,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type StudentState =
  | "ASSIGNED"
  | "MISSING"
  | "TURNED_IN"
  | "LATE"
  | "GRADED"
  | "NEEDS_REVISION";

interface StudentActivityItem {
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
  createdAt: string;
  studentState: StudentState;
  mySubmission: {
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

function fmtDate(iso: string | null) {
  if (!iso) return "No due date";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function StatePill({ state }: { state: StudentState }) {
  const map: Record<StudentState, { label: string; bg: string; dot: string }> = {
    GRADED: { label: "Graded", bg: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    TURNED_IN: { label: "Turned in", bg: "bg-indigo-50 text-indigo-700", dot: "bg-indigo-500" },
    LATE: { label: "Turned in late", bg: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
    NEEDS_REVISION: { label: "Needs revision", bg: "bg-rose-50 text-rose-700", dot: "bg-rose-500" },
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

export function StudentActivitiesList() {
  const [activities, setActivities] = useState<StudentActivityItem[]>([]);
  const [filter, setFilter] = useState<"ALL" | "TODO" | "TURNED_IN" | "GRADED">("ALL");
  const [search, setSearch] = useState("");

  const loadActivities = useCallback(async () => {
    const res = await fetch("/api/activities", { cache: "no-store" });
    if (res.ok) {
      setActivities((await res.json()).activities || []);
    }
  }, []);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  const todoCount = activities.filter((a) =>
    ["ASSIGNED", "MISSING", "NEEDS_REVISION"].includes(a.studentState)
  ).length;
  const turnedInCount = activities.filter((a) =>
    ["TURNED_IN", "LATE"].includes(a.studentState)
  ).length;
  const gradedCount = activities.filter((a) => a.studentState === "GRADED").length;

  const q = search.trim().toLowerCase();
  const filtered = activities.filter((a) => {
    if (filter === "TODO" && !["ASSIGNED", "MISSING", "NEEDS_REVISION"].includes(a.studentState))
      return false;
    if (filter === "TURNED_IN" && !["TURNED_IN", "LATE"].includes(a.studentState)) return false;
    if (filter === "GRADED" && a.studentState !== "GRADED") return false;
    if (!q) return true;
    return a.title.toLowerCase().includes(q) || a.topic.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
          Narrative Reports
        </h2>
        <p className="text-xs text-neutral-500 mt-1">
          Open a submission bin posted by your OJT coordinator to turn in your narrative report and view returned grades.
        </p>
      </div>

      {/* Balanced Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-neutral-100/90 p-1 border border-neutral-200/70 self-start"
        >
          {(
            [
              { id: "ALL", label: "All", count: activities.length },
              { id: "TODO", label: "To do", count: todoCount },
              { id: "TURNED_IN", label: "Turned in", count: turnedInCount },
              { id: "GRADED", label: "Graded", count: gradedCount },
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
                {tab.id === "TODO" && tab.count > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                )}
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
            placeholder="Search activities..."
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
                Score
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Status
              </TableHead>
              <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Action
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-neutral-100">
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-2 text-neutral-500">
                    <ClipboardList className="w-8 h-8 text-neutral-300" />
                    <p className="text-sm font-medium text-neutral-900">No activities here</p>
                    <p className="text-xs">
                      When your coordinator posts a new activity, it will appear here and in your notifications.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((a) => (
                <TableRow key={a.id} className="hover:bg-neutral-50/70 transition-colors">
                  <TableCell className="py-4 pl-5 max-w-md">
                    <Link
                      href={`/student/reports/${a.id}`}
                      className="font-medium text-neutral-900 text-sm hover:underline"
                    >
                      {a.title}
                    </Link>
                    <div className="text-xs text-neutral-400 mt-0.5">
                      Posted by {a.createdByName}
                    </div>
                  </TableCell>
                  <TableCell className="py-4 text-xs text-neutral-600 whitespace-nowrap">
                    {a.topic}
                  </TableCell>
                  <TableCell className="py-4 text-xs tabular-nums text-neutral-600 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                      {fmtDate(a.dueDate)}
                    </span>
                  </TableCell>
                  <TableCell className="py-4 text-xs tabular-nums whitespace-nowrap">
                    {a.mySubmission?.grade !== null && a.mySubmission?.grade !== undefined ? (
                      <span className="font-semibold text-neutral-900">
                        {a.mySubmission.grade}
                        <span className="text-neutral-400 font-normal">/{a.points}</span>
                      </span>
                    ) : (
                      <span className="text-neutral-400">{a.points} pts</span>
                    )}
                  </TableCell>
                  <TableCell className="py-4 whitespace-nowrap">
                    <StatePill state={a.studentState} />
                  </TableCell>
                  <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                    <Button
                      variant={
                        ["ASSIGNED", "MISSING", "NEEDS_REVISION"].includes(a.studentState)
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      asChild
                      className="h-8 rounded-lg px-3"
                    >
                      <Link href={`/student/reports/${a.id}`}>
                        {["ASSIGNED", "MISSING", "NEEDS_REVISION"].includes(a.studentState)
                          ? "Submit"
                          : "View"}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function getFileTypeMeta(fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  if (ext === "pdf") return { label: "PDF", badge: "PDF", tint: "bg-rose-50 text-rose-600" };
  if (ext === "doc" || ext === "docx")
    return { label: "Word Document", badge: "DOCX", tint: "bg-blue-50 text-blue-600" };
  if (ext === "txt") return { label: "Text Document", badge: "TXT", tint: "bg-neutral-100 text-neutral-600" };
  return { label: "Attachment", badge: ext.toUpperCase() || "FILE", tint: "bg-neutral-100 text-neutral-600" };
}

export function StudentActivityDetail({ activityId }: { activityId: string }) {
  const [activity, setActivity] = useState<StudentActivityItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [summary, setSummary] = useState("");
  const [commentOpen, setCommentOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadDetail = useCallback(async () => {
    const res = await fetch(`/api/activities/${activityId}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setActivity(data.activity);
      if (data.activity?.mySubmission?.summary) {
        setSummary(data.activity.mySubmission.summary);
      }
    }
    setLoading(false);
  }, [activityId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleTurnIn(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setNotice({ type: "err", text: "Please attach a file before turning in." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("summary", summary);
      const res = await fetch(`/api/activities/${activityId}/submit`, {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not turn in activity." });
      } else {
        setNotice({
          type: "ok",
          text: "Work turned in! Your coordinator has been notified.",
        });
        setFile(null);
        await loadDetail();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUnsubmit() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/activities/${activityId}/submit`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not unsubmit." });
      } else {
        setNotice({
          type: "ok",
          text: "Work unsubmitted. You can now attach an updated file and turn it in again.",
        });
        await loadDetail();
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="py-16 text-center text-xs text-neutral-400">Loading activity...</div>;
  }
  if (!activity) {
    return <div className="py-16 text-center text-sm text-neutral-500">Activity not found.</div>;
  }

  const sub = activity.mySubmission;
  const isTurnedIn = Boolean(sub) && activity.studentState !== "NEEDS_REVISION";
  const isGraded = activity.studentState === "GRADED";
  const isClosed = activity.status === "CLOSED";

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/student/reports"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Narrative Reports
        </Link>
      </div>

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

      {/* Google Classroom-style 2-Column Layout: Instructions + "Your Work" Card */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Activity Details & Instructions */}
        <div className="xl:col-span-8 space-y-5">
          <div className="pb-5 border-b border-neutral-200/80">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-neutral-100 text-neutral-800 flex items-center justify-center shrink-0 mt-0.5">
                <ClipboardList className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-950">
                  {activity.title}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500">
                  <span>{activity.createdByName}</span>
                  <span>&middot;</span>
                  <span>{activity.topic}</span>
                  <span>&middot;</span>
                  <span className="font-medium text-neutral-800">{activity.points} points</span>
                  <span>&middot;</span>
                  <span>Due {fmtDate(activity.dueDate)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="text-sm text-neutral-700 leading-7 whitespace-pre-wrap max-w-[72ch]">
            {activity.instructions || "Follow your coordinator's guidelines and attach your required OJT file."}
          </div>

          {/* Returned Coordinator Feedback */}
          {sub?.feedback && (
            <Card className="border-neutral-200/80 shadow-none bg-neutral-50/60">
              <CardContent className="p-5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Private Coordinator Feedback
                </div>
                <p className="text-sm text-neutral-800 leading-relaxed">{sub.feedback}</p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right: Clean White "Your work" Card (First Design + Ready Indicator) */}
        <div className="xl:col-span-4">
          <Card className="border-neutral-200/80 shadow-none">
            <CardContent className="p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-neutral-950">Your work</h3>
                {file && !isTurnedIn ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Ready to submit
                  </span>
                ) : (
                  <StatePill state={activity.studentState} />
                )}
              </div>

              {isGraded && sub && (
                <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 flex items-center justify-between">
                  <span className="text-xs font-medium text-emerald-800">Final Grade</span>
                  <span className="text-lg font-semibold tabular-nums text-emerald-900">
                    {sub.grade ?? "—"}
                    <span className="text-xs font-normal text-emerald-700">/{activity.points}</span>
                  </span>
                </div>
              )}

              {sub && (() => {
                const meta = getFileTypeMeta(sub.fileName);
                return (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs px-0.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        File uploaded &middot; Turned in
                      </span>
                      <a
                        href={`/api/reports/${sub.id}/download`}
                        className="text-neutral-500 hover:text-neutral-900 transition inline-flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" />
                        Download
                      </a>
                    </div>
                    <a
                      href={`/api/reports/${sub.id}/download`}
                      className="group flex items-stretch rounded-xl border border-emerald-200/90 bg-white overflow-hidden hover:border-emerald-300 transition"
                    >
                      <div className="flex-1 min-w-0 px-3.5 py-3 flex flex-col justify-center">
                        <span className="text-sm font-medium text-neutral-900 underline decoration-neutral-400 underline-offset-2 truncate group-hover:text-neutral-700">
                          {sub.fileName}
                        </span>
                        <span className="text-xs text-neutral-500 mt-1">
                          {meta.label} &middot;{" "}
                          {sub.fileSize < 1024
                            ? `${sub.fileSize} B`
                            : `${(sub.fileSize / 1024).toFixed(1)} KB`}
                        </span>
                      </div>
                      <div className="w-20 shrink-0 border-l border-neutral-200/80 bg-neutral-50/70 flex flex-col items-center justify-center gap-1 p-2">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center ${meta.tint}`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-[10px] font-semibold text-neutral-500">
                          {meta.badge}
                        </span>
                      </div>
                    </a>
                  </div>
                );
              })()}

              {isClosed && !isGraded ? (
                <div className="p-3.5 rounded-xl bg-neutral-100 text-neutral-600 text-xs flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>This submission bin is closed and no longer accepting submissions.</span>
                </div>
              ) : isGraded ? (
                <p className="text-xs text-neutral-500">
                  This submission has been graded and returned by your coordinator.
                </p>
              ) : isTurnedIn ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-neutral-500">
                    Your work is turned in and waiting for coordinator review. Need to change your file?
                  </p>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={handleUnsubmit}
                    className="w-full h-10 rounded-xl border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                  >
                    <RotateCcw className="w-4 h-4" />
                    {busy ? "Unsubmitting..." : "Unsubmit"}
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleTurnIn} className="space-y-4">
                  <div className="space-y-1.5">
                    {file ? (
                      (() => {
                        const meta = getFileTypeMeta(file.name);
                        return (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs px-0.5">
                              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                File attached &middot; Ready to submit
                              </span>
                              <button
                                type="button"
                                onClick={() => setFile(null)}
                                className="text-neutral-400 hover:text-neutral-800 transition"
                              >
                                Remove
                              </button>
                            </div>
                            <div className="flex items-stretch rounded-xl border border-emerald-200/90 bg-white overflow-hidden">
                              <div className="flex-1 min-w-0 px-3.5 py-3 flex flex-col justify-center">
                                <span className="text-sm font-medium text-neutral-900 underline decoration-neutral-400 underline-offset-2 truncate">
                                  {file.name}
                                </span>
                                <span className="text-xs text-neutral-500 mt-1">
                                  {meta.label} &middot;{" "}
                                  {file.size < 1024
                                    ? `${file.size} B`
                                    : `${(file.size / 1024).toFixed(1)} KB`}
                                </span>
                              </div>
                              <div className="w-20 shrink-0 border-l border-neutral-200/80 bg-neutral-50/70 flex flex-col items-center justify-center gap-1 p-2">
                                <span
                                  className={`w-7 h-7 rounded-full flex items-center justify-center ${meta.tint}`}
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                </span>
                                <span className="text-[10px] font-semibold text-neutral-500">
                                  {meta.badge}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })()
                    ) : (
                      <>
                        <Label className="text-xs font-medium text-neutral-700">Add attachment</Label>
                        <label className="flex flex-col items-center justify-center gap-1.5 px-4 py-5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/60 hover:bg-neutral-100/70 hover:border-neutral-400 cursor-pointer transition text-center">
                          <Upload className="w-5 h-5 text-neutral-400" />
                          <span className="text-xs font-medium text-neutral-700">
                            Click to attach file
                          </span>
                          <span className="text-[11px] text-neutral-400">
                            PDF, DOC, DOCX, or TXT up to 10 MB
                          </span>
                          <input
                            type="file"
                            className="hidden"
                            accept=".pdf,.doc,.docx,.txt"
                            onChange={(e) => setFile(e.target.files?.[0] || null)}
                          />
                        </label>
                      </>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="work-summary" className="text-xs font-medium text-neutral-700">
                      Short note <span className="text-neutral-400 font-normal">(optional)</span>
                    </Label>
                    <Textarea
                      id="work-summary"
                      rows={2}
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="Add a brief summary for your coordinator..."
                      className="resize-none rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white shadow-none"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={busy || !file}
                    className="w-full h-10 rounded-xl"
                  >
                    {busy
                      ? "Turning in..."
                      : activity.studentState === "NEEDS_REVISION"
                      ? "Resubmit Work"
                      : "Turn In"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
