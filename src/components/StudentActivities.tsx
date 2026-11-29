"use client";

import React, { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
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
  Plus,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  ExternalLink,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import {
  clearActivityDraft,
  loadActivityDraft,
  saveActivityDraft,
} from "@/lib/draftFilesDb";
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
    attachments?: {
      id: string;
      fileName: string;
      fileSize: number;
      mimeType: string;
    }[];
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

      {/* Balanced Search (Left) & Borderless Filter Tabs (Right) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activities..."
            className="w-full h-10 pl-9 pr-8 rounded-xl border border-neutral-200 bg-white shadow-sm text-[13px] text-neutral-900 placeholder:text-neutral-500 hover:border-blue-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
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

        <div
          role="tablist"
          className="inline-flex flex-wrap items-center gap-1.5 self-start sm:self-auto"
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
                className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-[#EFF4FC] text-slate-700 hover:bg-blue-100 hover:text-blue-700"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[11px] tabular-nums ${
                    active ? "text-blue-100" : "text-slate-500"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Activities Table */}
      <Card className="overflow-hidden border-neutral-200/80">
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
  if (ext === "pdf") return { label: "PDF", badge: "PDF", tint: "bg-rose-50 text-rose-600", isImage: false };
  if (ext === "doc" || ext === "docx")
    return { label: "Word Document", badge: "DOCX", tint: "bg-blue-50 text-blue-600", isImage: false };
  if (ext === "txt") return { label: "Text Document", badge: "TXT", tint: "bg-neutral-100 text-neutral-600", isImage: false };
  if (ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "webp")
    return { label: "Image", badge: ext.toUpperCase(), tint: "bg-sky-50 text-sky-600", isImage: true };
  return { label: "Attachment", badge: ext.toUpperCase() || "FILE", tint: "bg-neutral-100 text-neutral-600", isImage: false };
}

type PreviewSourceItem =
  | {
      key: string;
      fileName: string;
      fileSize: number;
      source: "remote";
      reportId: string;
      attachmentId?: string;
    }
  | {
      key: string;
      fileName: string;
      fileSize: number;
      source: "local";
      file: File;
    };

export function StudentActivityDetail({ activityId }: { activityId: string }) {
  const [activity, setActivity] = useState<StudentActivityItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [files, setFiles] = useState<File[]>([]);
  const [summary, setSummary] = useState("");
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const { showNotice: setNotice } = useToast();

  // In-system Document Preview Modal state
  const [previewItems, setPreviewItems] = useState<PreviewSourceItem[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number>(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(100);
  const [previewData, setPreviewData] = useState<{
    kind: "pdf" | "image" | "text" | "unsupported";
    url?: string;
    text?: string;
    message?: string;
    downloadUrl?: string;
  } | null>(null);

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

  // Restore saved draft files & summary from IndexedDB across reloads / navigation
  useEffect(() => {
    let active = true;
    setDraftHydrated(false);
    loadActivityDraft(activityId).then((draft) => {
      if (!active) return;
      if (draft) {
        if (draft.files.length > 0) setFiles(draft.files);
        if (draft.summary) setSummary((prev) => prev || draft.summary);
      }
      setDraftHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [activityId]);

  // Persist draft files & summary whenever they change after hydration
  useEffect(() => {
    if (!draftHydrated) return;
    saveActivityDraft(activityId, files, summary);
  }, [activityId, files, summary, draftHydrated]);

  // Keyboard shortcuts for preview lightbox (Escape, ArrowLeft, ArrowRight)
  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPreviewOpen(false);
      if (e.key === "ArrowLeft" && previewItems.length > 1) {
        setPreviewIndex((i) => (i - 1 + previewItems.length) % previewItems.length);
      }
      if (e.key === "ArrowRight" && previewItems.length > 1) {
        setPreviewIndex((i) => (i + 1) % previewItems.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewOpen, previewItems.length]);

  useEffect(() => {
    setPreviewZoom(100);
  }, [previewIndex, previewOpen]);

  // Load preview content whenever the active preview item changes
  useEffect(() => {
    if (!previewOpen || !previewItems[previewIndex]) return;
    const current = previewItems[previewIndex];
    let active = true;
    let objectUrl: string | null = null;

    setPreviewLoading(true);
    setPreviewData(null);

    if (current.source === "local") {
      const ext = current.fileName.split(".").pop()?.toLowerCase() || "";
      if (ext === "pdf") {
        objectUrl = URL.createObjectURL(current.file);
        setPreviewData({ kind: "pdf", url: objectUrl });
        setPreviewLoading(false);
      } else if (ext === "png" || ext === "jpg" || ext === "jpeg" || ext === "webp") {
        objectUrl = URL.createObjectURL(current.file);
        setPreviewData({ kind: "image", url: objectUrl });
        setPreviewLoading(false);
      } else if (ext === "txt") {
        current.file
          .text()
          .then((text) => {
            if (!active) return;
            setPreviewData({ kind: "text", text });
          })
          .catch(() => {
            if (!active) return;
            setPreviewData({
              kind: "unsupported",
              message: "Could not read this text file locally.",
            });
          })
          .finally(() => {
            if (active) setPreviewLoading(false);
          });
      } else {
        setPreviewData({
          kind: "unsupported",
          message:
            ext === "docx"
              ? "DOCX inline preview will be available right after you turn in this file."
              : `Inline preview is not available for .${ext || "this"} files.`,
        });
        setPreviewLoading(false);
      }
    } else {
      const previewUrl = current.attachmentId
        ? `/api/reports/${current.reportId}/preview?attachmentId=${encodeURIComponent(current.attachmentId)}`
        : `/api/reports/${current.reportId}/preview`;
      const downloadUrl = current.attachmentId
        ? `/api/reports/${current.reportId}/download?attachmentId=${encodeURIComponent(current.attachmentId)}`
        : `/api/reports/${current.reportId}/download`;

      fetch(previewUrl)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active) return;
          setPreviewData(
            data
              ? { ...data, downloadUrl }
              : {
                  kind: "unsupported",
                  message: "Unable to load preview. Please download the file.",
                  downloadUrl,
                }
          );
        })
        .catch(() => {
          if (!active) return;
          setPreviewData({
            kind: "unsupported",
            message: "Unable to load preview. Please download the file.",
            downloadUrl,
          });
        })
        .finally(() => {
          if (active) setPreviewLoading(false);
        });
    }

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewOpen, previewItems, previewIndex]);

  function openPreview(items: PreviewSourceItem[], index: number) {
    setPreviewItems(items);
    setPreviewIndex(index);
    setPreviewOpen(true);
  }

  function handleAddFiles(selected: FileList | null) {
    if (!selected || selected.length === 0) return;
    const incoming = Array.from(selected);
    setFiles((prev) => {
      const merged = [...prev];
      for (const f of incoming) {
        const dup = merged.some(
          (existing) =>
            existing.name === f.name &&
            existing.size === f.size &&
            existing.lastModified === f.lastModified
        );
        if (!dup) merged.push(f);
      }
      if (merged.length > 10) {
        setNotice({ type: "err", text: "You can attach up to 10 files per submission." });
        return merged.slice(0, 10);
      }
      return merged;
    });
  }

  function removeStagedFile(index: number) {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleTurnIn(e: React.FormEvent) {
    e.preventDefault();
    if (files.length === 0) {
      setNotice({ type: "err", text: "Please attach at least one file before turning in." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const fd = new FormData();
      for (const f of files) {
        fd.append("files", f);
      }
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
          text:
            files.length === 1
              ? "Work turned in! Your coordinator has been notified."
              : `${files.length} files turned in! Your coordinator has been notified.`,
        });
        setFiles([]);
        await clearActivityDraft(activityId);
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
            <Card className="border-neutral-200/80 bg-neutral-50/60">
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
          <Card className="border-neutral-200/80">
            <CardContent className="p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-neutral-950">Your work</h3>
                {files.length > 0 && !isTurnedIn ? (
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
                const uploadedList: PreviewSourceItem[] =
                  sub.attachments && sub.attachments.length > 0
                    ? sub.attachments.map((att) => ({
                        key: att.id,
                        fileName: att.fileName,
                        fileSize: att.fileSize,
                        source: "remote" as const,
                        reportId: sub.id,
                        attachmentId: att.id,
                      }))
                    : [
                        {
                          key: sub.id,
                          fileName: sub.fileName,
                          fileSize: sub.fileSize,
                          source: "remote" as const,
                          reportId: sub.id,
                        },
                      ];

                return (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs px-0.5">
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {uploadedList.length === 1
                          ? "File uploaded · Turned in"
                          : `${uploadedList.length} files uploaded · Turned in`}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {uploadedList.map((item, idx) => {
                        const meta = getFileTypeMeta(item.fileName);
                        const downloadHref =
                          item.source === "remote" && item.attachmentId
                            ? `/api/reports/${item.reportId}/download?attachmentId=${encodeURIComponent(item.attachmentId)}`
                            : `/api/reports/${sub.id}/download`;
                        return (
                          <div
                            key={item.key}
                            className="group flex items-stretch rounded-xl border border-neutral-200 bg-white overflow-hidden hover:border-blue-400 transition"
                          >
                            <button
                              type="button"
                              onClick={() => openPreview(uploadedList, idx)}
                              className="flex-1 min-w-0 px-3.5 py-3 flex flex-col justify-center text-left focus:outline-none"
                              title={`Open ${item.fileName}`}
                            >
                              <span className="text-sm font-medium text-neutral-900 group-hover:text-blue-700 underline decoration-neutral-300 group-hover:decoration-blue-400 underline-offset-2 truncate transition-colors">
                                {item.fileName}
                              </span>
                              <span className="text-xs text-neutral-500 mt-1">
                                {meta.label} &middot;{" "}
                                {item.fileSize < 1024
                                  ? `${item.fileSize} B`
                                  : `${(item.fileSize / 1024).toFixed(1)} KB`}
                              </span>
                            </button>
                            <a
                              href={downloadHref}
                              onClick={(e) => e.stopPropagation()}
                              title="Download file"
                              className="w-16 shrink-0 border-l border-neutral-200/80 bg-neutral-50/70 hover:bg-blue-50/60 flex flex-col items-center justify-center gap-1 p-2 transition-colors"
                            >
                              <span
                                className={`w-7 h-7 rounded-full flex items-center justify-center ${meta.tint}`}
                              >
                                {meta.isImage ? (
                                  <ImageIcon className="w-3.5 h-3.5" />
                                ) : (
                                  <FileText className="w-3.5 h-3.5" />
                                )}
                              </span>
                              <span className="text-[10px] font-semibold text-neutral-500 inline-flex items-center gap-0.5">
                                {meta.badge}
                              </span>
                            </a>
                          </div>
                        );
                      })}
                    </div>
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
                    Your work is turned in and waiting for coordinator review. Need to change your files?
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
                  <div className="space-y-2">
                    {files.length > 0 ? (
                      (() => {
                        const localPreviewList: PreviewSourceItem[] = files.map((f, i) => ({
                          key: `${f.name}-${f.size}-${f.lastModified}-${i}`,
                          fileName: f.name,
                          fileSize: f.size,
                          source: "local" as const,
                          file: f,
                        }));
                        return (
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between text-xs px-0.5">
                              <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {files.length === 1
                                  ? "1 file attached · Ready to submit"
                                  : `${files.length} files attached · Ready to submit`}
                              </span>
                              <button
                                type="button"
                                onClick={() => setFiles([])}
                                className="text-neutral-400 hover:text-neutral-800 transition"
                              >
                                Clear all
                              </button>
                            </div>

                            <div className="space-y-2">
                              {files.map((f, idx) => {
                                const meta = getFileTypeMeta(f.name);
                                return (
                                  <div
                                    key={`${f.name}-${f.size}-${f.lastModified}-${idx}`}
                                    className="group flex items-stretch rounded-xl border border-neutral-200 bg-white overflow-hidden hover:border-blue-400 transition"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => openPreview(localPreviewList, idx)}
                                      className="flex-1 min-w-0 px-3.5 py-2.5 flex flex-col justify-center text-left focus:outline-none"
                                      title={`Preview ${f.name}`}
                                    >
                                      <span className="text-sm font-medium text-neutral-900 group-hover:text-blue-700 underline decoration-neutral-300 group-hover:decoration-blue-400 underline-offset-2 truncate transition-colors">
                                        {f.name}
                                      </span>
                                      <span className="text-xs text-neutral-500 mt-0.5">
                                        {meta.label} &middot;{" "}
                                        {f.size < 1024
                                          ? `${f.size} B`
                                          : `${(f.size / 1024).toFixed(1)} KB`}
                                      </span>
                                    </button>
                                    <div className="w-12 shrink-0 border-l border-neutral-200/80 bg-neutral-50/70 flex items-center justify-center">
                                      <button
                                        type="button"
                                        onClick={() => removeStagedFile(idx)}
                                        title={`Remove ${f.name}`}
                                        className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                      >
                                        <X className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            {files.length < 10 && (
                              <label className="flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/60 hover:bg-blue-50/50 hover:border-blue-400 text-xs font-medium text-neutral-700 hover:text-blue-700 cursor-pointer transition">
                                <Plus className="w-3.5 h-3.5" />
                                Add another file
                                <input
                                  type="file"
                                  multiple
                                  className="hidden"
                                  accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
                                  onChange={(e) => {
                                    handleAddFiles(e.target.files);
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <>
                        <Label className="text-xs font-medium text-neutral-700">Add attachments</Label>
                        <label className="flex flex-col items-center justify-center gap-1.5 px-4 py-5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/60 hover:bg-blue-50/40 hover:border-blue-400 cursor-pointer transition text-center">
                          <Upload className="w-5 h-5 text-neutral-400" />
                          <span className="text-xs font-medium text-neutral-700">
                            Click to attach one or more files
                          </span>
                          <span className="text-[11px] text-neutral-400">
                            PDF, DOC, DOCX, TXT, or images &middot; up to 10 MB each
                          </span>
                          <input
                            type="file"
                            multiple
                            className="hidden"
                            accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
                            onChange={(e) => {
                              handleAddFiles(e.target.files);
                              e.target.value = "";
                            }}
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
                    disabled={busy || files.length === 0}
                    className="w-full h-10 rounded-xl"
                  >
                    {busy
                      ? "Turning in..."
                      : activity.studentState === "NEEDS_REVISION"
                      ? "Resubmit Work"
                      : files.length > 1
                      ? `Turn In (${files.length} files)`
                      : "Turn In"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Full-Screen Dark Lightbox Document Previewer (Google Classroom style) */}
      {previewOpen &&
        previewItems[previewIndex] &&
        typeof document !== "undefined" &&
        createPortal(
          (() => {
            const currentItem = previewItems[previewIndex];
            const currentMeta = getFileTypeMeta(currentItem.fileName);
            const badgeBg =
              currentMeta.badge === "PDF"
                ? "bg-rose-600 text-white"
                : currentMeta.badge === "DOCX"
                ? "bg-blue-600 text-white"
                : currentMeta.isImage
                ? "bg-sky-600 text-white"
                : "bg-neutral-600 text-white";
            const isPdf = previewData?.kind === "pdf" && Boolean(previewData.url);

            return (
              <div
                className="fixed inset-0 z-[100] bg-[#18191c]/95 flex flex-col select-none"
                onClick={() => setPreviewOpen(false)}
              >
                {/* Top Dark Header Bar */}
                <div
                  className="px-3 sm:px-5 h-14 bg-[#18191c] border-b border-white/10 flex items-center justify-between gap-3 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(false)}
                      className="p-2 rounded-full text-neutral-300 hover:text-white hover:bg-white/10 transition shrink-0"
                      aria-label="Close preview"
                    >
                      <X className="w-4 h-4" />
                    </button>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide shrink-0 ${badgeBg}`}
                    >
                      {currentMeta.badge}
                    </span>
                    <span className="text-sm font-medium text-white truncate">
                      {currentItem.fileName}
                    </span>
                    <span className="text-xs text-neutral-400 shrink-0 hidden md:inline">
                      &middot;{" "}
                      {currentItem.fileSize < 1024
                        ? `${currentItem.fileSize} B`
                        : `${(currentItem.fileSize / 1024).toFixed(1)} KB`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {previewData?.url && (
                      <a
                        href={previewData.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-medium text-neutral-100 transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Open in new tab</span>
                      </a>
                    )}
                    {previewData?.downloadUrl && (
                      <a
                        href={previewData.downloadUrl}
                        className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 text-xs font-medium text-neutral-100 transition"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download</span>
                      </a>
                    )}
                  </div>
                </div>

                {/* Rounded Dark Floating Pill Toolbar (for multi-file switcher & text/image zoom) */}
                {(previewItems.length > 1 ||
                  previewData?.kind === "text" ||
                  previewData?.kind === "image") && (
                  <div
                    className="mx-3 sm:mx-5 my-2.5 px-3.5 py-1.5 rounded-full bg-[#24262b] border border-white/10 flex items-center justify-between gap-3 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
                      {previewItems.length > 1 ? (
                        <>
                          <span className="text-[11px] font-medium text-neutral-400 shrink-0 pr-1.5">
                            File {previewIndex + 1} / {previewItems.length}
                          </span>
                          {previewItems.map((item, idx) => {
                            const active = idx === previewIndex;
                            return (
                              <button
                                key={item.key}
                                type="button"
                                onClick={() => setPreviewIndex(idx)}
                                className={`inline-flex items-center h-7 px-3 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                                  active
                                    ? "bg-blue-600 text-white"
                                    : "bg-white/5 text-neutral-300 hover:bg-white/15 hover:text-white"
                                }`}
                              >
                                <span className="max-w-[160px] truncate">{item.fileName}</span>
                              </button>
                            );
                          })}
                        </>
                      ) : (
                        <span className="text-xs text-neutral-300 px-1">
                          {currentMeta.label} Preview
                        </span>
                      )}
                    </div>

                    {(previewData?.kind === "text" || previewData?.kind === "image") && (
                      <div className="flex items-center gap-1 shrink-0 text-neutral-200">
                        <button
                          type="button"
                          onClick={() => setPreviewZoom((z) => Math.max(60, z - 20))}
                          className="p-1.5 rounded-full hover:bg-white/10 transition"
                          aria-label="Zoom out"
                        >
                          <ZoomOut className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-medium tabular-nums w-11 text-center">
                          {previewZoom}%
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewZoom((z) => Math.min(200, z + 20))}
                          className="p-1.5 rounded-full hover:bg-white/10 transition"
                          aria-label="Zoom in"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Full-Height Document Stage */}
                <div
                  className={`flex-1 min-h-0 relative flex items-center justify-center overflow-hidden ${
                    isPdf ? "p-0" : "px-3 sm:px-14 pb-4"
                  }`}
                >
                  {/* Left / Right Lightbox Arrows for Multiple Files */}
                  {previewItems.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewIndex(
                            (i) => (i - 1 + previewItems.length) % previewItems.length
                          );
                        }}
                        className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-black/60 hover:bg-black/85 border border-white/15 text-white absolute left-3 top-1/2 -translate-y-1/2 z-10 transition"
                        aria-label="Previous file"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewIndex((i) => (i + 1) % previewItems.length);
                        }}
                        className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-black/60 hover:bg-black/85 border border-white/15 text-white absolute right-3 top-1/2 -translate-y-1/2 z-10 transition"
                        aria-label="Next file"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  {previewLoading ? (
                    <div
                      className="text-xs text-neutral-300"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Loading document preview...
                    </div>
                  ) : isPdf && previewData?.url ? (
                    <iframe
                      src={`${previewData.url}#view=FitH`}
                      title={currentItem.fileName}
                      className="w-full h-full border-0 bg-[#2b2d31]"
                      onClick={(e) => e.stopPropagation()}
                    />
                  ) : previewData?.kind === "image" && previewData.url ? (
                    <div
                      className="w-full h-full overflow-auto flex items-center justify-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <img
                        src={previewData.url}
                        alt={currentItem.fileName}
                        style={{ width: `${previewZoom}%`, maxWidth: "none" }}
                        className="max-h-full w-auto rounded-md shadow-2xl object-contain bg-white transition-all"
                      />
                    </div>
                  ) : previewData?.kind === "text" ? (
                    <div
                      className="w-full h-full overflow-y-auto flex justify-center py-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div
                        style={{
                          width: `${Math.min(1100, Math.round(760 * (previewZoom / 100)))}px`,
                        }}
                        className="max-w-full min-h-full bg-white rounded-sm shadow-2xl px-8 sm:px-14 py-10 sm:py-12 select-text"
                      >
                        <article
                          style={{ fontSize: `${Math.round(14 * (previewZoom / 100))}px` }}
                          className="text-neutral-800 leading-7 whitespace-pre-wrap font-sans"
                        >
                          {previewData.text}
                        </article>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="max-w-md w-full rounded-2xl bg-[#1e2025] border border-white/10 p-8 text-center shadow-2xl flex flex-col items-center gap-3"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <FileText className="w-10 h-10 text-neutral-400" />
                      <p className="text-sm font-medium text-white">
                        No preview available
                      </p>
                      <p className="text-xs text-neutral-400">
                        {previewData?.message ||
                          "Inline preview is not supported for this file format."}
                      </p>
                      {previewData?.downloadUrl && (
                        <a
                          href={previewData.downloadUrl}
                          className="mt-2 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white transition"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download to View
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
}
