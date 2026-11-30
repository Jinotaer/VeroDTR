"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Camera,
  ShieldCheck,
  Search,
  X,
  Clock,
  MapPin,
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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

interface AttendanceItem {
  id: string;
  date: string;
  amIn: string | null;
  amOut: string | null;
  pmIn: string | null;
  pmOut: string | null;
  renderedMinutes: number;
  undertimeMinutes: number;
  taskNote: string | null;
  latitude?: number | null;
  longitude?: number | null;
  evidencePath?: string | null;
  evidenceType?: string | null;
  evidenceHash?: string | null;
  entryMode?: string;
  manualReason?: string | null;
  status: string;
  student: {
    id: string;
    studentNumber: string;
    course: string;
    user: { fullName: string; email: string };
  };
}

function fmtTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function fmtHours(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function fmtDate(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function CoordinatorAttendanceQueue() {
  const [logs, setLogs] = useState<AttendanceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<"ALL" | "LIVE" | "MANUAL">("ALL");
  const [search, setSearch] = useState("");
  const [viewingProofLog, setViewingProofLog] = useState<AttendanceItem | null>(null);

  const loadData = useCallback(async () => {
    try {
      const attRes = await fetch("/api/attendance", { cache: "no-store" });
      if (attRes.ok) {
        setLogs((await attRes.json()).logs || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const liveCount = logs.filter((l) => l.entryMode !== "MANUAL").length;
  const manualCount = logs.filter((l) => l.entryMode === "MANUAL").length;

  const q = search.trim().toLowerCase();
  const filteredLogs = logs.filter((l) => {
    const isManual = l.entryMode === "MANUAL";
    if (filterMode === "LIVE" && isManual) return false;
    if (filterMode === "MANUAL" && !isManual) return false;
    if (!q) return true;
    return (
      l.student.user.fullName.toLowerCase().includes(q) ||
      l.student.studentNumber.toLowerCase().includes(q) ||
      l.date.toLowerCase().includes(q) ||
      (l.taskNote || "").toLowerCase().includes(q) ||
      (l.manualReason || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
          Attendance Monitor
        </h2>
        <p className="text-xs text-neutral-500 mt-1">
          Monitor student AM/PM shift logs, live vs. manual entries, and watermarked photo proofs. Printed DTRs are signed by each student&apos;s on-site supervisor.
        </p>
      </div>

      {/* Left Search Bar + Right Borderless Filter Pills */}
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
            placeholder="Search student, ID, or date..."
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
              { id: "ALL", label: "All", count: logs.length },
              { id: "LIVE", label: "Live Punch", count: liveCount },
              { id: "MANUAL", label: "Manual Entry", count: manualCount },
            ] as const
          ).map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setFilterMode(tab.id)}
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

      {/* Full-Width Attendance Monitor Table */}
      <Card className="overflow-hidden border-neutral-200/80">
        <Table>
          <TableHeader>
            <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
              <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                Student
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Date
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                Shift Times
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Rendered
              </TableHead>
              <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Entry Mode
              </TableHead>
              <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                Details
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-neutral-100">
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center text-xs text-neutral-400">
                  Loading attendance logs...
                </TableCell>
              </TableRow>
            ) : filteredLogs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-14 text-center text-xs text-neutral-500">
                  {q
                    ? `No attendance logs match "${search.trim()}".`
                    : filterMode === "ALL"
                    ? "No student attendance logs recorded yet."
                    : `No ${filterMode === "LIVE" ? "Live Punch" : "Manual Entry"} logs found.`}
                </TableCell>
              </TableRow>
            ) : (
              filteredLogs.map((log) => {
                const isManual = log.entryMode === "MANUAL";
                return (
                  <TableRow key={log.id} className="hover:bg-neutral-50/70 transition-colors">
                    <TableCell className="py-3.5 pl-5 whitespace-nowrap">
                      <div className="font-medium text-sm text-neutral-900">
                        {log.student.user.fullName}
                      </div>
                      <div className="text-[11px] text-neutral-400 font-mono">
                        {log.student.studentNumber}
                      </div>
                    </TableCell>

                    <TableCell className="py-3.5 text-xs font-medium text-neutral-700 whitespace-nowrap">
                      {fmtDate(log.date)}
                    </TableCell>

                    <TableCell className="py-3.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-700 tabular-nums">
                        <span>
                          <span className="text-neutral-400">AM:</span> {fmtTime(log.amIn)} –{" "}
                          {fmtTime(log.amOut)}
                        </span>
                        <span>
                          <span className="text-neutral-400">PM:</span> {fmtTime(log.pmIn)} –{" "}
                          {fmtTime(log.pmOut)}
                        </span>
                      </div>
                      {log.taskNote && (
                        <p className="text-[11px] text-neutral-500 mt-1 max-w-md truncate">
                          {log.taskNote}
                        </p>
                      )}
                      {isManual && log.manualReason && (
                        <p className="text-[11px] text-amber-700 mt-0.5 max-w-md truncate">
                          Reason: {log.manualReason}
                        </p>
                      )}
                    </TableCell>

                    <TableCell className="py-3.5 whitespace-nowrap">
                      <div className="text-sm font-semibold text-neutral-900 tabular-nums">
                        {fmtHours(log.renderedMinutes)}
                      </div>
                      {log.undertimeMinutes > 0 && (
                        <div className="text-[11px] text-amber-600 tabular-nums">
                          {log.undertimeMinutes}m undertime
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="py-3.5 whitespace-nowrap">
                      {isManual ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                          <AlertCircle className="w-3 h-3" />
                          Manual Entry
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" />
                          Live Punch
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="py-3.5 pr-5 text-right whitespace-nowrap">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setViewingProofLog(log)}
                        className="h-8 rounded-lg border-neutral-200 text-xs text-neutral-700 hover:text-blue-700 hover:border-blue-300"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Details
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Attendance Proof & Details Modal */}
      <Dialog
        open={Boolean(viewingProofLog)}
        onOpenChange={(open) => {
          if (!open) setViewingProofLog(null);
        }}
      >
        <DialogContent className="sm:max-w-[560px] max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              Attendance Details &amp; Proof
            </DialogTitle>
            <DialogDescription className="text-xs">
              {viewingProofLog
                ? `${viewingProofLog.student.user.fullName} (${viewingProofLog.student.studentNumber}) · ${fmtDate(viewingProofLog.date)}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {viewingProofLog && (
            <div className="space-y-4">
              {/* Photo Proof */}
              {viewingProofLog.evidencePath ? (
                <div className="rounded-xl overflow-hidden border border-neutral-200 bg-neutral-950">
                  <img
                    src={`/api/attendance/${viewingProofLog.id}/evidence`}
                    alt={`Attendance proof for ${viewingProofLog.student.user.fullName}`}
                    className="w-full max-h-[45vh] object-contain"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 py-8 px-4 text-center flex flex-col items-center gap-1.5">
                  <Camera className="w-6 h-6 text-neutral-300" />
                  <p className="text-xs font-medium text-neutral-600">No photo proof attached</p>
                  <p className="text-[11px] text-neutral-400">
                    This shift was logged before photo proof was required.
                  </p>
                </div>
              )}

              {/* 4-Slot Shift Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { label: "AM Time In", val: viewingProofLog.amIn },
                    { label: "AM Time Out", val: viewingProofLog.amOut },
                    { label: "PM Time In", val: viewingProofLog.pmIn },
                    { label: "PM Time Out", val: viewingProofLog.pmOut },
                  ] as const
                ).map((slot) => (
                  <div
                    key={slot.label}
                    className="rounded-xl border border-neutral-200/80 bg-neutral-50/60 px-3 py-2"
                  >
                    <div className="text-[10px] font-medium uppercase tracking-wider text-neutral-400">
                      {slot.label}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-neutral-900 tabular-nums">
                      {fmtTime(slot.val)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Shift Metadata */}
              <div className="rounded-xl bg-neutral-50 border border-neutral-200/80 p-3.5 space-y-2 text-xs text-neutral-600">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-neutral-500">
                    <Clock className="w-3.5 h-3.5" />
                    Rendered Hours
                  </span>
                  <span className="font-semibold text-neutral-900 tabular-nums">
                    {fmtHours(viewingProofLog.renderedMinutes)}
                    {viewingProofLog.undertimeMinutes > 0 && (
                      <span className="ml-1.5 font-medium text-amber-600">
                        ({viewingProofLog.undertimeMinutes}m undertime)
                      </span>
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">Entry Mode</span>
                  {viewingProofLog.entryMode === "MANUAL" ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                      <AlertCircle className="w-3 h-3" />
                      Manual Entry
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                      <CheckCircle2 className="w-3 h-3" />
                      Live Punch
                    </span>
                  )}
                </div>

                {viewingProofLog.latitude != null && viewingProofLog.longitude != null && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-neutral-500">
                      <MapPin className="w-3.5 h-3.5" />
                      GPS Coordinates
                    </span>
                    <span className="font-mono text-[11px] text-neutral-800">
                      {viewingProofLog.latitude.toFixed(5)}, {viewingProofLog.longitude.toFixed(5)}
                    </span>
                  </div>
                )}

                {viewingProofLog.evidenceHash && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-neutral-500 shrink-0">SHA-256 Proof Hash</span>
                    <code className="font-mono text-[10px] text-neutral-700 truncate max-w-[280px]">
                      {viewingProofLog.evidenceHash}
                    </code>
                  </div>
                )}
              </div>

              {/* Manual Reason (if manual) */}
              {viewingProofLog.entryMode === "MANUAL" && viewingProofLog.manualReason && (
                <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3.5 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Manual Entry Reason
                  </div>
                  <p className="text-xs text-amber-950 leading-relaxed whitespace-pre-wrap">
                    {viewingProofLog.manualReason}
                  </p>
                </div>
              )}

              {/* Daily Accomplishment Note */}
              {viewingProofLog.taskNote && (
                <div className="rounded-xl bg-white border border-neutral-200/80 p-3.5 space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    Daily Accomplishment Note
                  </div>
                  <p className="text-xs text-neutral-800 leading-relaxed whitespace-pre-wrap">
                    {viewingProofLog.taskNote}
                  </p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
