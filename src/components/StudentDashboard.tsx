"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Clock,
  Download,
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertCircle,
  CalendarDays,
  QrCode,
  ExternalLink,
  MapPin,
  ArrowRight,
  FileText,
  FolderCheck,
  Camera,
  SlidersHorizontal,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { StudentOverviewCharts } from "@/components/StudentOverviewCharts";
import { useToast } from "@/components/ui/toast";
import {
  AttendanceEvidenceCapture,
  CapturedEvidence,
} from "@/components/AttendanceEvidenceCapture";
import {
  DEFAULT_SHIFT_SCHEDULE,
  SHIFT_PRESETS,
  formatScheduleSummary,
  getActiveLivePunch,
  getAllPunchWindowStatuses,
  getNextUpcomingPunch,
  getPunchWindowBounds,
  validateShiftSchedule,
  type ShiftSchedule,
} from "@/lib/schedule";

export type StudentSection = "overview" | "attendance" | "reports" | "compliance";

interface AttendanceLog {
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
  supervisorRemarks: string | null;
}

interface ProgressSummary {
  requiredHours: number;
  renderedMinutes: number;
  approvedMinutes: number;
  pendingMinutes: number;
  remainingMinutes: number;
  completionPercent: number;
  daysLogged: number;
  averageDailyMinutes: number;
  estimatedWorkDaysLeft: number;
  projectedFinishDate: string | null;
}

interface NarrativeReport {
  id: string;
  title: string;
  reportType: string;
  weekNumber: number | null;
  fileName: string;
  fileSize: number;
  summary: string | null;
  status: string;
  feedback: string | null;
  grade: number | null;
  createdAt: string;
}

interface DtrSnapshot {
  id: string;
  verificationCode: string;
  month: string;
  template: string;
  format: string;
  totalMinutes: number;
  createdAt: string;
}

interface ComplianceDoc {
  id: string;
  docType: string;
  fileName: string;
  status: string;
  remarks: string | null;
}

const COMPLIANCE_TYPES = [
  { key: "MOA", label: "Memorandum of Agreement (MOA)", hint: "Signed agreement between school and host company" },
  { key: "ENDORSEMENT", label: "School Endorsement Letter", hint: "Official endorsement from your OJT coordinator" },
  { key: "RESUME", label: "Resume / CV", hint: "Updated student curriculum vitae" },
  { key: "MEDICAL", label: "Medical Clearance", hint: "Fit-to-work certificate from clinic or hospital" },
  { key: "CONSENT", label: "Parent / Guardian Consent", hint: "Signed waiver and parental approval form" },
];

function fmtTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function fmtDateReadable(dateStr: string) {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { main: dateStr, weekday: "" };
  return {
    main: d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
    weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
  };
}

function fmtHours(mins: number) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function statusVariant(status: string): "success" | "warning" | "info" | "destructive" | "secondary" {
  switch (status) {
    case "APPROVED":
    case "VERIFIED":
      return "success";
    case "PENDING":
      return "warning";
    case "SUBMITTED":
    case "UPLOADED":
      return "info";
    case "NEEDS_REVISION":
    case "REJECTED":
      return "destructive";
    default:
      return "secondary";
  }
}

export function StudentDashboard({
  section = "overview",
  studentProfile,
}: {
  section?: StudentSection;
  studentProfile: {
    id: string;
    studentNumber: string;
    course: string;
    section: string;
    requiredHours: number;
    companyName: string;
    supervisorName: string;
    coordinatorName?: string | null;
    departmentName?: string | null;
  } | null;
}) {
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [template, setTemplate] = useState<"CSC48" | "SCHOOL">("CSC48");

  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [todayLog, setTodayLog] = useState<AttendanceLog | null>(null);
  const [progress, setProgress] = useState<ProgressSummary | null>(null);
  const [reports, setReports] = useState<NarrativeReport[]>([]);
  const [snapshots, setSnapshots] = useState<DtrSnapshot[]>([]);
  const [documents, setDocuments] = useState<ComplianceDoc[]>([]);

  const [taskNote, setTaskNote] = useState("");
  const [clockTime, setClockTime] = useState("");
  const [punching, setPunching] = useState<string | null>(null);
  const [exporting, setExporting] = useState<string | null>(null);
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [attendanceTab, setAttendanceTab] = useState<"live" | "manual">("live");
  const defaultToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const [manualDate, setManualDate] = useState(defaultToday);
  const [manualAmIn, setManualAmIn] = useState("08:00");
  const [manualAmOut, setManualAmOut] = useState("12:00");
  const [manualPmIn, setManualPmIn] = useState("13:00");
  const [manualPmOut, setManualPmOut] = useState("17:00");
  const [manualReason, setManualReason] = useState("");
  const [submittingManual, setSubmittingManual] = useState(false);
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  const [shiftSchedule, setShiftSchedule] = useState<ShiftSchedule>(DEFAULT_SHIFT_SCHEDULE);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [schedAmIn, setSchedAmIn] = useState(DEFAULT_SHIFT_SCHEDULE.scheduleAmIn);
  const [schedAmOut, setSchedAmOut] = useState(DEFAULT_SHIFT_SCHEDULE.scheduleAmOut);
  const [schedPmIn, setSchedPmIn] = useState(DEFAULT_SHIFT_SCHEDULE.schedulePmIn);
  const [schedPmOut, setSchedPmOut] = useState(DEFAULT_SHIFT_SCHEDULE.schedulePmOut);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [capturedEvidence, setCapturedEvidence] = useState<CapturedEvidence | null>(null);
  const [viewingEvidenceLog, setViewingEvidenceLog] = useState<AttendanceLog | null>(null);
  const { showNotice: setNotice } = useToast();

  const [reportTitle, setReportTitle] = useState("");
  const [reportType, setReportType] = useState("WEEKLY");
  const [weekNumber, setWeekNumber] = useState("2");
  const [reportSummary, setReportSummary] = useState("");
  const [reportFile, setReportFile] = useState<File | null>(null);
  const [uploadingReport, setUploadingReport] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [joiningDept, setJoiningDept] = useState(false);
  const [pendingInvites, setPendingInvites] = useState<
    Array<{
      id: string;
      cohortName: string;
      course: string;
      section: string;
      academicTerm: string;
      requiredHours: number;
      coordinatorName: string;
      departmentName: string;
    }>
  >([]);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);
  const [joinedCoordinator, setJoinedCoordinator] = useState<{
    fullName: string;
    departmentName: string;
  } | null>(
    studentProfile?.coordinatorName
      ? {
          fullName: studentProfile.coordinatorName,
          departmentName: studentProfile.departmentName || "OJT Department",
        }
      : null
  );

  useEffect(() => {
    fetch("/api/student/invitations")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.invitations) setPendingInvites(d.invitations);
      })
      .catch(() => {});
  }, []);

  async function handleRespondInvite(invitationId: string, action: "ACCEPT" | "DECLINE") {
    setRespondingInviteId(invitationId);
    setNotice(null);
    try {
      const res = await fetch("/api/student/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not update invitation." });
      } else {
        setPendingInvites((prev) => prev.filter((i) => i.id !== invitationId));
        if (action === "ACCEPT" && data.cohort) {
          setJoinedCoordinator({
            fullName: data.cohort.coordinatorName,
            departmentName: data.cohort.departmentName,
          });
          setNotice({
            type: "ok",
            text: `Joined ${data.cohort.name}! You will now receive submission bins from ${data.cohort.coordinatorName}.`,
          });
          await loadData();
        }
      }
    } finally {
      setRespondingInviteId(null);
    }
  }

  async function handleJoinDepartment(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    setJoiningDept(true);
    setNotice(null);
    try {
      const res = await fetch("/api/student/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode: joinCodeInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not join department." });
      } else {
        setJoinedCoordinator({
          fullName: data.coordinator.fullName,
          departmentName: data.coordinator.departmentName,
        });
        setJoinCodeInput("");
        setNotice({
          type: "ok",
          text: `Joined ${data.coordinator.departmentName} (${data.coordinator.fullName})!`,
        });
        await loadData();
      }
    } finally {
      setJoiningDept(false);
    }
  }

  const loadData = useCallback(async () => {
    const [attRes, repRes, snapRes, docRes] = await Promise.all([
      fetch(`/api/attendance?month=${selectedMonth}`),
      fetch("/api/reports"),
      fetch("/api/dtr/snapshots"),
      fetch("/api/documents"),
    ]);

    if (attRes.ok) {
      const att = await attRes.json();
      setLogs(att.logs || []);
      setTodayLog(att.todayLog || null);
      setProgress(att.progress || null);
      if (att.schedule) {
        const safeSchedule: ShiftSchedule = {
          scheduleAmIn: att.schedule.scheduleAmIn || DEFAULT_SHIFT_SCHEDULE.scheduleAmIn,
          scheduleAmOut: att.schedule.scheduleAmOut || DEFAULT_SHIFT_SCHEDULE.scheduleAmOut,
          schedulePmIn: att.schedule.schedulePmIn || DEFAULT_SHIFT_SCHEDULE.schedulePmIn,
          schedulePmOut: att.schedule.schedulePmOut || DEFAULT_SHIFT_SCHEDULE.schedulePmOut,
          scheduleConfigured: Boolean(att.schedule.scheduleConfigured),
        };
        setShiftSchedule(safeSchedule);
        setManualAmIn(safeSchedule.scheduleAmIn);
        setManualAmOut(safeSchedule.scheduleAmOut);
        setManualPmIn(safeSchedule.schedulePmIn);
        setManualPmOut(safeSchedule.schedulePmOut);
      }
      if (att.todayLog?.taskNote) {
        setTaskNote((prev) => prev || att.todayLog.taskNote);
      }
    }
    if (repRes.ok) setReports((await repRes.json()).reports || []);
    if (snapRes.ok) setSnapshots((await snapRes.json()).snapshots || []);
    if (docRes.ok) setDocuments((await docRes.json()).documents || []);
  }, [selectedMonth]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const updateClock = () => {
      const current = new Date();
      setNowTick(current);
      setClockTime(
        current.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          hour12: true,
        })
      );
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  async function handlePunch(action: "AM_IN" | "AM_OUT" | "PM_IN" | "PM_OUT") {
    setPunching(action);
    setNotice(null);

    let coords: { latitude?: number; longitude?: number } = {};
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 2500 })
        );
        coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      } catch {
        // Optional geolocation
      }
    }

    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          taskNote: taskNote.trim() || undefined,
          evidenceDataUrl: capturedEvidence?.dataUrl,
          evidenceType: capturedEvidence?.type,
          ...coords,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not record attendance." });
      } else {
        setNotice({ type: "ok", text: `Recorded ${action.replace("_", " ")} successfully.` });
        setCapturedEvidence(null);
        await loadData();
      }
    } finally {
      setPunching(null);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (manualReason.trim().length < 5) {
      setNotice({
        type: "err",
        text: "Please enter a brief reason (at least 5 characters) for your manual attendance request.",
      });
      return;
    }
    setSubmittingManual(true);
    setNotice(null);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "MANUAL",
          date: manualDate,
          amIn: manualAmIn || null,
          amOut: manualAmOut || null,
          pmIn: manualPmIn || null,
          pmOut: manualPmOut || null,
          manualReason: manualReason.trim(),
          taskNote: taskNote.trim() || undefined,
          evidenceDataUrl: capturedEvidence?.dataUrl,
          evidenceType: capturedEvidence?.type,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not submit manual attendance." });
      } else {
        setNotice({
          type: "ok",
          text: `Manual attendance request for ${manualDate} submitted (flagged as MANUAL ENTRY for supervisor review).`,
        });
        setManualReason("");
        setCapturedEvidence(null);
        setAttendanceModalOpen(false);
        await loadData();
      }
    } finally {
      setSubmittingManual(false);
    }
  }

  const punchStatuses = getAllPunchWindowStatuses(shiftSchedule, nowTick, todayLog);
  const activeLivePunch = getActiveLivePunch(shiftSchedule, nowTick, todayLog);
  const nextUpcomingPunch = getNextUpcomingPunch(shiftSchedule, nowTick, todayLog);
  const allFourDone = Boolean(
    todayLog?.amIn && todayLog?.amOut && todayLog?.pmIn && todayLog?.pmOut
  );

  function openScheduleModal() {
    setSchedAmIn(shiftSchedule.scheduleAmIn);
    setSchedAmOut(shiftSchedule.scheduleAmOut);
    setSchedPmIn(shiftSchedule.schedulePmIn);
    setSchedPmOut(shiftSchedule.schedulePmOut);
    setScheduleModalOpen(true);
  }

  async function handleSaveSchedule(e: React.FormEvent) {
    e.preventDefault();
    const candidate: ShiftSchedule = {
      scheduleAmIn: schedAmIn,
      scheduleAmOut: schedAmOut,
      schedulePmIn: schedPmIn,
      schedulePmOut: schedPmOut,
    };
    const check = validateShiftSchedule(candidate);
    if (!check.valid) {
      setNotice({ type: "err", text: check.error });
      return;
    }

    setSavingSchedule(true);
    setNotice(null);
    try {
      const res = await fetch("/api/student/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(candidate),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not save shift schedule." });
      } else {
        setShiftSchedule(data.schedule);
        setManualAmIn(data.schedule.scheduleAmIn);
        setManualAmOut(data.schedule.scheduleAmOut);
        setManualPmIn(data.schedule.schedulePmIn);
        setManualPmOut(data.schedule.schedulePmOut);
        setScheduleModalOpen(false);
        setNotice({
          type: "ok",
          text: `Shift schedule saved (${formatScheduleSummary(data.schedule)}).`,
        });
      }
    } finally {
      setSavingSchedule(false);
    }
  }

  async function handleExport(format: "pdf" | "xlsx") {
    setExporting(format);
    setNotice(null);
    try {
      const url = `/api/dtr/export?month=${selectedMonth}&format=${format}&template=${template}`;
      const res = await fetch(url);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setNotice({ type: "err", text: data.error || "Export failed." });
        return;
      }
      const code = res.headers.get("X-Verification-Code");
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `DTR_${selectedMonth}_${template}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);
      setNotice({
        type: "ok",
        text: `Exported ${template} ${format.toUpperCase()}! Verification Code: ${code || "Generated"}`,
      });
      await loadData();
    } finally {
      setExporting(null);
    }
  }

  async function handleReportUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!reportFile) {
      setNotice({ type: "err", text: "Please select a file to upload." });
      return;
    }
    setUploadingReport(true);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("title", reportTitle);
      fd.append("reportType", reportType);
      if (reportType === "WEEKLY" && weekNumber) fd.append("weekNumber", weekNumber);
      fd.append("summary", reportSummary);
      fd.append("file", reportFile);

      const res = await fetch("/api/reports", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Upload failed." });
      } else {
        setNotice({ type: "ok", text: "Narrative report uploaded and sent for coordinator review." });
        setReportTitle("");
        setReportSummary("");
        setReportFile(null);
        setReportModalOpen(false);
        await loadData();
      }
    } finally {
      setUploadingReport(false);
    }
  }

  async function handleComplianceUpload(docType: string, file: File) {
    setUploadingDoc(docType);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("docType", docType);
      fd.append("file", file);
      const res = await fetch("/api/documents", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Document upload failed." });
      } else {
        setNotice({ type: "ok", text: `Uploaded ${docType} document.` });
        await loadData();
      }
    } finally {
      setUploadingDoc(null);
    }
  }

  const renderedHoursNum = progress ? (progress.renderedMinutes / 60).toFixed(1) : "0.0";
  const remainingHoursNum = progress
    ? (progress.remainingMinutes / 60).toFixed(1)
    : String(studentProfile?.requiredHours || 500);

  const punchCard = (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <div>
          <CardTitle>Today&apos;s Attendance</CardTitle>
          <CardDescription className="flex items-center gap-1 mt-1">
            <MapPin className="w-3 h-3" />
            Optional GPS tag captured on punch
          </CardDescription>
        </div>
        <div className="text-right">
          <div className="font-mono text-sm font-bold text-foreground">
            {clockTime || "--:--:--"}
          </div>
          <div className="text-[11px] text-muted-foreground">
            Rendered: {fmtHours(todayLog?.renderedMinutes ?? 0)}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              { key: "AM_IN", label: "AM Time In", val: todayLog?.amIn },
              { key: "AM_OUT", label: "AM Time Out", val: todayLog?.amOut },
              { key: "PM_IN", label: "PM Time In", val: todayLog?.pmIn },
              { key: "PM_OUT", label: "PM Time Out", val: todayLog?.pmOut },
            ] as const
          ).map((btn) => (
            <button
              key={btn.key}
              disabled={punching !== null || todayLog?.status === "APPROVED"}
              onClick={() => handlePunch(btn.key)}
              className={`p-3 rounded-xl border text-left transition ${
                btn.val
                  ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                  : "bg-muted/40 border-border hover:border-slate-400 hover:bg-card text-foreground"
              } disabled:opacity-60`}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {btn.label}
              </div>
              <div className="mt-1 text-sm font-bold">
                {punching === btn.key ? "Saving..." : btn.val ? fmtTime(btn.val) : "Punch Now"}
              </div>
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="daily-task-note">
            Daily Accomplishment Note (included on School DTR)
          </Label>
          <Textarea
            id="daily-task-note"
            rows={2}
            value={taskNote}
            onChange={(e) => setTaskNote(e.target.value)}
            placeholder="Briefly describe today's OJT tasks..."
          />
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      {section === "overview" && (
        <div className="space-y-6">
          {/* Pending Email Cohort Invitations */}
          {pendingInvites.length > 0 && (
            <div className="space-y-2.5">
              {pendingInvites.map((inv) => (
                <Card
                  key={inv.id}
                  className="border-blue-300 bg-gradient-to-r from-[#DBEAFE]/70 via-[#EFF6FF] to-white"
                >
                  <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-600 text-white">
                          Cohort Invitation
                        </span>
                        <span className="text-xs font-medium text-blue-800">
                          {inv.departmentName}
                        </span>
                      </div>
                      <div className="mt-1.5 text-sm font-bold text-slate-950">
                        {inv.coordinatorName} invited you to join {inv.cohortName}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {inv.course} &middot; {inv.academicTerm} &middot; {inv.requiredHours} required OJT hours
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        disabled={respondingInviteId === inv.id}
                        onClick={() => handleRespondInvite(inv.id, "ACCEPT")}
                        className="h-9 rounded-lg px-4"
                      >
                        {respondingInviteId === inv.id ? "Joining..." : "Accept & Join"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={respondingInviteId === inv.id}
                        onClick={() => handleRespondInvite(inv.id, "DECLINE")}
                        className="h-9 rounded-lg border-slate-200 bg-white text-slate-600"
                      >
                        Decline
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {!joinedCoordinator && (
            <Card className="border-blue-200/90 bg-gradient-to-r from-[#EFF6FF] via-white to-[#F8FAFF]">
              <CardContent className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-950">
                    Join Your College Department
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Enter the invite code from your Department OJT Coordinator (e.g.{" "}
                    <code className="font-mono font-semibold text-blue-700">CCS-2026-VERO</code>) to receive narrative report bins and attendance approvals.
                  </p>
                </div>
                <form onSubmit={handleJoinDepartment} className="flex items-center gap-2 shrink-0">
                  <Input
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Enter join code..."
                    className="w-44 h-9 font-mono uppercase bg-white border-blue-200"
                    required
                  />
                  <Button type="submit" disabled={joiningDept} className="h-9 rounded-lg px-4">
                    {joiningDept ? "Joining..." : "Join"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Clean Overview Header with Quick Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
                OJT Overview
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                Track your rendered hours, completion pace, and recent attendance activity.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Button onClick={() => setAttendanceModalOpen(true)} className="h-9 rounded-lg px-4">
                <Clock className="w-4 h-4" />
                Attendance
              </Button>
              <Button
                variant="outline"
                onClick={() => setExportModalOpen(true)}
                className="h-9 rounded-lg px-4 border-neutral-200 text-neutral-800 hover:bg-neutral-50"
              >
                <Download className="w-4 h-4 text-emerald-600" />
                Export DTR
              </Button>
            </div>
          </div>

          {/* Minimalist KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-5">
                <div className="text-[13px] font-medium text-neutral-500">Total Hours Rendered</div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {renderedHoursNum}
                  <span className="text-base font-normal text-neutral-400 ml-1">hrs</span>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs">
                  {(progress?.requiredHours ?? studentProfile?.requiredHours ?? 0) > 0 ? (
                    <>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium tabular-nums">
                        ↑ {progress?.completionPercent ?? 0}%
                      </span>
                      <span className="text-neutral-400">
                        of {progress?.requiredHours ?? studentProfile?.requiredHours} hrs
                      </span>
                    </>
                  ) : (
                    <span className="text-neutral-400">Join a cohort to set goal</span>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="text-[13px] font-medium text-neutral-500">Remaining OJT Hours</div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {(progress?.requiredHours ?? studentProfile?.requiredHours ?? 0) > 0 ? (
                    <>
                      {remainingHoursNum}
                      <span className="text-base font-normal text-neutral-400 ml-1">hrs</span>
                    </>
                  ) : (
                    "—"
                  )}
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs">
                  {(progress?.requiredHours ?? studentProfile?.requiredHours ?? 0) > 0 ? (
                    progress && progress.daysLogged > 0 ? (
                      <>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 font-medium tabular-nums">
                          {progress.estimatedWorkDaysLeft} days
                        </span>
                        <span className="text-neutral-400">left at current pace</span>
                      </>
                    ) : (
                      <span className="text-neutral-400">No shifts logged yet</span>
                    )
                  ) : (
                    <span className="text-neutral-400">Waiting for cohort</span>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="text-[13px] font-medium text-neutral-500">Projected Finish</div>
                <div className="mt-2.5 text-2xl font-semibold tracking-tight text-neutral-950">
                  {progress?.projectedFinishDate
                    ? new Date(progress.projectedFinishDate + "T00:00:00").toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                    : "—"}
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs">
                  {progress && progress.daysLogged > 0 ? (
                    <>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium tabular-nums">
                        {fmtHours(progress.averageDailyMinutes)}/day
                      </span>
                      <span className="text-neutral-400">average shift</span>
                    </>
                  ) : (
                    <span className="text-neutral-400">Log your first shift</span>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="text-[13px] font-medium text-neutral-500">Host Company</div>
                <div className="mt-2.5 text-base font-semibold tracking-tight text-neutral-950 truncate">
                  {studentProfile?.companyName || "Unassigned"}
                </div>
                <div className="mt-1 text-xs text-neutral-500 truncate">
                  {studentProfile?.supervisorName || "Unassigned"}
                </div>
                <div className="mt-2.5 text-[11px] font-mono text-neutral-400">
                  {studentProfile?.studentNumber}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* shadcn/ui Charts: Daily Hours Bar Chart + OJT Completion Donut */}
          <StudentOverviewCharts
            logs={logs}
            approvedMinutes={progress?.approvedMinutes ?? 0}
            pendingMinutes={progress?.pendingMinutes ?? 0}
            remainingMinutes={
              progress?.remainingMinutes ?? (studentProfile?.requiredHours ?? 500) * 60
            }
            completionPercent={progress?.completionPercent ?? 0}
            requiredHours={progress?.requiredHours ?? studentProfile?.requiredHours ?? 500}
          />

          {/* Refined Recent Attendance Logs */}
          <Card className="overflow-hidden border-neutral-200/80">
            <CardHeader className="border-b border-neutral-100 flex-row items-center justify-between space-y-0 py-4">
              <div>
                <CardTitle className="text-[15px] font-semibold text-neutral-900">
                  Recent Attendance
                </CardTitle>
                <CardDescription className="mt-0.5">
                  Your latest recorded OJT shifts &middot; {reports.length} reports submitted &middot;{" "}
                  {documents.length}/{COMPLIANCE_TYPES.length} compliance docs
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild className="text-neutral-600 hover:text-neutral-900">
                <Link href="/student/attendance">
                  View all
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                  <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    Date
                  </TableHead>
                  <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    AM Session
                  </TableHead>
                  <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    PM Session
                  </TableHead>
                  <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    Rendered
                  </TableHead>
                  <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    Status
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-neutral-100">
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-10 text-center text-xs text-neutral-400">
                      No shifts logged yet. Click <strong>Attendance</strong> above to clock in.
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.slice(0, 5).map((log) => {
                    const d = fmtDateReadable(log.date);
                    return (
                      <TableRow key={log.id} className="hover:bg-neutral-50/70 transition-colors">
                        <TableCell className="py-3.5 pl-5 whitespace-nowrap">
                          <span className="font-medium text-neutral-900 text-sm">{d.main}</span>
                          <span className="text-xs text-neutral-400 ml-2">{d.weekday}</span>
                        </TableCell>
                        <TableCell className="py-3.5 text-[13px] tabular-nums text-neutral-600 whitespace-nowrap">
                          {fmtTime(log.amIn)} – {fmtTime(log.amOut)}
                        </TableCell>
                        <TableCell className="py-3.5 text-[13px] tabular-nums text-neutral-600 whitespace-nowrap">
                          {fmtTime(log.pmIn)} – {fmtTime(log.pmOut)}
                        </TableCell>
                        <TableCell className="py-3.5 font-semibold text-[13px] tabular-nums text-neutral-900 whitespace-nowrap">
                          {fmtHours(log.renderedMinutes)}
                        </TableCell>
                        <TableCell className="py-3.5 pr-5 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                              log.status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700"
                                : log.status === "REJECTED"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                log.status === "APPROVED"
                                  ? "bg-emerald-500"
                                  : log.status === "REJECTED"
                                  ? "bg-rose-500"
                                  : "bg-amber-500"
                              }`}
                            />
                            {log.status === "APPROVED"
                              ? "Approved"
                              : log.status === "REJECTED"
                              ? "Rejected"
                              : "Pending"}
                          </span>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {section === "attendance" && (
        <>
          <div className="space-y-4">
            {/* Clean Full-Width Header Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
                    Daily Time Record
                  </h2>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-600 tabular-nums">
                    {logs.length} {logs.length === 1 ? "day" : "days"} &middot;{" "}
                    {fmtHours(
                      logs
                        .filter((l) => l.status !== "REJECTED")
                        .reduce((acc, l) => acc + l.renderedMinutes, 0)
                    )}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  Record your daily AM/PM punches or export an official verifiable DTR.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <Input
                  type="month"
                  aria-label="Filter month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-44 h-9 bg-white border-neutral-200 text-neutral-800"
                />
                <Button
                  onClick={() => {
                    setAttendanceTab(activeLivePunch ? "live" : "manual");
                    setAttendanceModalOpen(true);
                  }}
                  className="h-9 rounded-lg px-4"
                >
                  <Clock className="w-4 h-4" />
                  {activeLivePunch ? activeLivePunch.label : "Attendance"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setExportModalOpen(true)}
                  className="h-9 rounded-lg px-4 border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  Export DTR
                </Button>
              </div>
            </div>

            {/* Clean Live 1-Tap Shift Banner Card */}
            <Card className="border-neutral-200/80 bg-white">
              <CardContent className="p-4 sm:p-5 space-y-4">
                {/* Top Bar: Clock + Shift Summary (Left) & Aligned Actions (Right) */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-neutral-100">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
                    <div className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                      <span className="font-mono text-[15px] font-semibold text-neutral-950 tabular-nums">
                        {clockTime || "--:--:--"}
                      </span>
                    </div>
                    <span className="text-neutral-300 hidden sm:inline">&middot;</span>
                    <span className="text-xs text-neutral-500">
                      Rendered today:{" "}
                      <strong className="font-semibold text-neutral-900 tabular-nums">
                        {fmtHours(todayLog?.renderedMinutes ?? 0)}
                      </strong>
                    </span>
                    <span className="text-neutral-300 hidden sm:inline">&middot;</span>
                    <button
                      type="button"
                      onClick={openScheduleModal}
                      className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-blue-600 transition group"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-neutral-400 group-hover:text-blue-600 transition" />
                      <span>
                        Shift:{" "}
                        <strong className="font-medium text-neutral-800 group-hover:text-blue-600">
                          {formatScheduleSummary(shiftSchedule)}
                        </strong>
                      </span>
                      <span className="text-[11px] font-medium text-blue-600 underline underline-offset-2">
                        Edit
                      </span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {todayLog?.status === "APPROVED" ? (
                      <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-50 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Approved &amp; locked
                      </span>
                    ) : allFourDone ? (
                      <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-blue-50 text-xs font-medium text-blue-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                        Shift complete
                      </span>
                    ) : activeLivePunch ? (
                      <Button
                        onClick={() => {
                          setAttendanceTab("live");
                          setAttendanceModalOpen(true);
                        }}
                        className="h-9 rounded-lg px-4"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        {activeLivePunch.label}
                      </Button>
                    ) : nextUpcomingPunch ? (
                      <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-neutral-100 text-xs font-medium text-neutral-600">
                        <Clock className="w-3.5 h-3.5 text-neutral-400" />
                        {nextUpcomingPunch.shortLabel} opens {nextUpcomingPunch.windowStartLabel}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-neutral-100 text-xs font-medium text-neutral-500">
                        <Clock className="w-3.5 h-3.5 text-neutral-400" />
                        Outside shift hours
                      </span>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setAttendanceTab("manual");
                        setAttendanceModalOpen(true);
                      }}
                      className="h-9 rounded-lg px-3.5 border-neutral-200 text-neutral-700 hover:text-neutral-950 hover:bg-neutral-50"
                    >
                      Manual Correction
                    </Button>
                  </div>
                </div>

                {/* Balanced 4-Column Shift Timeline */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      { key: "AM_IN", label: "AM Time In", val: todayLog?.amIn },
                      { key: "AM_OUT", label: "AM Time Out", val: todayLog?.amOut },
                      { key: "PM_IN", label: "PM Time In", val: todayLog?.pmIn },
                      { key: "PM_OUT", label: "PM Time Out", val: todayLog?.pmOut },
                    ] as const
                  ).map((step) => {
                    const status = punchStatuses[step.key];
                    const isDone = status.state === "COMPLETED";
                    const isOpen = status.state === "OPEN" && todayLog?.status !== "APPROVED";
                    const isClosed = status.state === "WINDOW_CLOSED";
                    return (
                      <div
                        key={step.key}
                        title={status.reason}
                        className={`rounded-xl border px-3.5 py-2.5 transition ${
                          isDone
                            ? "bg-emerald-50/50 border-emerald-200/80"
                            : isOpen
                            ? "bg-blue-50/60 border-blue-300"
                            : "bg-neutral-50/60 border-neutral-200/70"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-[11px] font-medium text-neutral-500">
                            {step.label}
                          </span>
                          {isDone ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : isOpen ? (
                            <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                          ) : null}
                        </div>
                        <div
                          className={`mt-1 text-sm font-semibold tabular-nums ${
                            isDone
                              ? "text-neutral-950"
                              : isOpen
                              ? "text-blue-700"
                              : isClosed
                              ? "text-neutral-400"
                              : "text-neutral-600"
                          }`}
                        >
                          {step.val
                            ? fmtTime(step.val)
                            : isOpen
                            ? "Open now"
                            : isClosed
                            ? "Closed"
                            : status.targetLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            {/* Full-Width Refined DTR Table */}
            <Card className="overflow-hidden border-neutral-200/80">
              <Table>
                <TableHeader>
                  <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                    <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Date
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      AM In
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      AM Out
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      PM In
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      PM Out
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Rendered
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase hidden xl:table-cell">
                      Accomplishment
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Proof
                    </TableHead>
                    <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Status
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-neutral-100">
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-16 text-center">
                        <div className="flex flex-col items-center gap-2 text-neutral-500">
                          <Clock className="w-8 h-8 text-neutral-300" />
                          <p className="text-sm font-medium text-neutral-900">
                            No attendance records for {selectedMonth}
                          </p>
                          <p className="text-xs max-w-xs">
                            Click the <strong>Attendance</strong> button above to log your morning or afternoon shift.
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((log) => {
                      const d = fmtDateReadable(log.date);
                      return (
                        <TableRow
                          key={log.id}
                          className="hover:bg-neutral-50/70 transition-colors"
                        >
                          <TableCell className="py-3.5 pl-5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-neutral-900 text-sm">
                                {d.main}
                              </span>
                              <span className="text-xs text-neutral-400">{d.weekday}</span>
                              {log.entryMode === "MANUAL" ? (
                                <span
                                  title={log.manualReason || "Manual correction request"}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/80"
                                >
                                  MANUAL
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                                  LIVE
                                </span>
                              )}
                            </div>
                            {log.manualReason && (
                              <p className="text-[11px] text-amber-700/90 mt-0.5 max-w-[240px] truncate">
                                Reason: {log.manualReason}
                              </p>
                            )}
                            {log.taskNote && (
                              <p className="text-xs text-neutral-400 mt-0.5 max-w-[220px] truncate xl:hidden">
                                {log.taskNote}
                              </p>
                            )}
                          </TableCell>
                          <TableCell className="py-3.5 text-[13px] tabular-nums text-neutral-600 whitespace-nowrap">
                            {fmtTime(log.amIn)}
                          </TableCell>
                          <TableCell className="py-3.5 text-[13px] tabular-nums text-neutral-600 whitespace-nowrap">
                            {fmtTime(log.amOut)}
                          </TableCell>
                          <TableCell className="py-3.5 text-[13px] tabular-nums text-neutral-600 whitespace-nowrap">
                            {fmtTime(log.pmIn)}
                          </TableCell>
                          <TableCell className="py-3.5 text-[13px] tabular-nums text-neutral-600 whitespace-nowrap">
                            {fmtTime(log.pmOut)}
                          </TableCell>
                          <TableCell className="py-3.5 whitespace-nowrap tabular-nums">
                            <span className="font-semibold text-neutral-900 text-[13px]">
                              {fmtHours(log.renderedMinutes)}
                            </span>
                            {log.undertimeMinutes > 0 && (
                              <span className="ml-1.5 text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded-md">
                                -{log.undertimeMinutes}m
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="py-3.5 text-xs text-neutral-500 max-w-xs truncate hidden xl:table-cell">
                            {log.taskNote || <span className="text-neutral-300">—</span>}
                          </TableCell>
                          <TableCell className="py-3.5 whitespace-nowrap">
                            {log.evidencePath ? (
                              <button
                                type="button"
                                onClick={() => setViewingEvidenceLog(log)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 transition"
                              >
                                <Camera className="w-3.5 h-3.5 text-emerald-600" />
                                View
                              </button>
                            ) : (
                              <span className="text-xs text-neutral-300">—</span>
                            )}
                          </TableCell>
                          <TableCell className="py-3.5 pr-5 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                                log.status === "APPROVED"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : log.status === "REJECTED"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  log.status === "APPROVED"
                                    ? "bg-emerald-500"
                                    : log.status === "REJECTED"
                                    ? "bg-rose-500"
                                    : "bg-amber-500"
                                }`}
                              />
                              {log.status === "APPROVED"
                                ? "Approved"
                                : log.status === "REJECTED"
                                ? "Rejected"
                                : "Pending"}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </Card>
          </div>
        </>
      )}

      {(section === "overview" || section === "attendance") && (
        <>
          {/* Polished Attendance Punch & Manual Correction Modal */}
          <Dialog open={attendanceModalOpen} onOpenChange={setAttendanceModalOpen}>
            <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
              <DialogHeader className="pr-8">
                <DialogTitle className="text-base font-semibold text-neutral-950">
                  Record Attendance
                </DialogTitle>
                <DialogDescription className="text-xs text-neutral-500">
                  Use Live 1-Tap Punch for server-verified timestamps, or request a flagged manual correction for missed shifts.
                </DialogDescription>
              </DialogHeader>

              {/* Mode Switcher: Live 1-Tap Punch vs Manual Correction */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-neutral-100">
                <button
                  type="button"
                  onClick={() => setAttendanceTab("live")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                    attendanceTab === "live"
                      ? "bg-white text-slate-950 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Live 1-Tap Punch
                </button>
                <button
                  type="button"
                  onClick={() => setAttendanceTab("manual")}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 ${
                    attendanceTab === "manual"
                      ? "bg-white text-slate-950 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  Manual Correction
                </button>
              </div>

              {attendanceTab === "live" ? (
                <div className="space-y-4">
                  {/* Dedicated Live Clock Banner */}
                  <div className="rounded-xl bg-neutral-50 border border-neutral-200/80 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-white border border-neutral-200/80 flex items-center justify-center text-blue-600 shrink-0">
                        <Clock className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[11px] font-medium text-neutral-500 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-neutral-400" />
                          {new Date().toLocaleDateString("en-US", {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })}
                        </div>
                        <div className="text-xs text-neutral-500">
                          Rendered today:{" "}
                          <strong className="text-neutral-900 tabular-nums">
                            {fmtHours(todayLog?.renderedMinutes ?? 0)}
                          </strong>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-semibold tracking-tight tabular-nums whitespace-nowrap text-neutral-950">
                        {clockTime || "--:--:--"}
                      </div>
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                        <CheckCircle2 className="w-3 h-3" />
                        {todayLog?.status === "APPROVED" ? "Approved & locked" : "Server time locked"}
                      </span>
                    </div>
                  </div>

                  {/* 4-Step Shift Status Strip (Window-Guarded & Locked Once Recorded) */}
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { key: "AM_IN", label: "AM Time In", val: todayLog?.amIn },
                        { key: "AM_OUT", label: "AM Time Out", val: todayLog?.amOut },
                        { key: "PM_IN", label: "PM Time In", val: todayLog?.pmIn },
                        { key: "PM_OUT", label: "PM Time Out", val: todayLog?.pmOut },
                      ] as const
                    ).map((btn) => {
                      const status = punchStatuses[btn.key];
                      const done = status.state === "COMPLETED";
                      const isOpen = status.state === "OPEN" && todayLog?.status !== "APPROVED";
                      return (
                        <button
                          key={btn.key}
                          type="button"
                          disabled={!isOpen || punching !== null}
                          title={status.reason}
                          onClick={() => handlePunch(btn.key)}
                          className={`p-3 rounded-xl border text-left transition-all ${
                            done
                              ? "bg-emerald-50/70 border-emerald-200/90 text-emerald-950 cursor-default"
                              : isOpen
                              ? "bg-blue-50/70 border-blue-300 ring-1 ring-blue-500/20 text-blue-950 hover:bg-blue-50"
                              : "bg-neutral-50/70 border-neutral-200 text-neutral-400 cursor-not-allowed"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                              {btn.label}
                            </span>
                            {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                            {isOpen && (
                              <span className="text-[10px] font-semibold text-blue-700">Open</span>
                            )}
                          </div>
                          <div
                            className={`mt-1 text-sm font-semibold tabular-nums ${
                              done ? "text-emerald-800" : isOpen ? "text-blue-700" : "text-neutral-500"
                            }`}
                          >
                            {punching === btn.key
                              ? "Locking time..."
                              : btn.val
                              ? fmtTime(btn.val)
                              : todayLog?.status === "APPROVED"
                              ? "Locked"
                              : isOpen
                              ? "Tap to Punch"
                              : status.state === "TOO_EARLY"
                              ? `Opens ${status.windowStartLabel}`
                              : "Window closed"}
                          </div>
                          <div className="mt-0.5 text-[10px] text-neutral-400">
                            Shift: {status.targetLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {todayLog?.status === "APPROVED" ? (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        Today&apos;s attendance log has already been <strong>approved and locked</strong> by your supervisor.
                      </span>
                    </div>
                  ) : (
                    <>
                      {/* Auto-Watermarked Photo Proof Capture */}
                      <AttendanceEvidenceCapture
                        studentLabel={
                          studentProfile
                            ? `${studentProfile.studentNumber} • ${studentProfile.companyName}`
                            : "OJT Student"
                        }
                        value={capturedEvidence}
                        onChange={setCapturedEvidence}
                      />

                      {/* Clean Accomplishment Note */}
                      <div className="space-y-1.5">
                        <Label htmlFor="modal-task-note" className="text-xs font-medium text-neutral-700">
                          Daily Accomplishment Note <span className="text-neutral-400 font-normal">(optional)</span>
                        </Label>
                        <Textarea
                          id="modal-task-note"
                          rows={2}
                          value={taskNote}
                          onChange={(e) => setTaskNote(e.target.value)}
                          placeholder="Briefly describe today's OJT tasks..."
                          className="resize-none rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-neutral-900/10 focus-visible:border-neutral-400 shadow-none"
                        />
                      </div>

                      {/* Primary Submit Punch Button at Bottom */}
                      {activeLivePunch ? (
                        <Button
                          type="button"
                          disabled={punching !== null}
                          onClick={() => handlePunch(activeLivePunch.action)}
                          className="w-full h-11 rounded-xl text-sm font-semibold shadow-xs"
                        >
                          <Clock className="w-4 h-4" />
                          {punching === activeLivePunch.action
                            ? `Submitting ${activeLivePunch.shortLabel}...`
                            : `Submit ${activeLivePunch.label} (${clockTime || "Live"})`}
                        </Button>
                      ) : allFourDone ? (
                        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-3 text-xs text-blue-800 flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                          <span>All 4 punches for today are recorded and pending coordinator approval.</span>
                        </div>
                      ) : (
                        <div className="rounded-xl bg-amber-50/80 border border-amber-200/90 px-4 py-3 text-xs text-amber-900 space-y-2">
                          <div className="flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                              {nextUpcomingPunch
                                ? `No live punch window is open right now. ${nextUpcomingPunch.label} opens at ${nextUpcomingPunch.windowStartLabel}.`
                                : `You are outside your scheduled shift hours (${formatScheduleSummary(shiftSchedule)}). Missed a punch?`}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pl-6">
                            <button
                              type="button"
                              onClick={() => setAttendanceTab("manual")}
                              className="text-xs font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
                            >
                              Switch to Manual Correction
                            </button>
                            <span className="text-amber-400">&middot;</span>
                            <button
                              type="button"
                              onClick={() => {
                                setAttendanceModalOpen(false);
                                openScheduleModal();
                              }}
                              className="text-xs font-medium text-amber-800 hover:underline"
                            >
                              Edit Shift Schedule
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <form onSubmit={handleManualSubmit} className="space-y-4">
                  {/* Amber Flagged Warning */}
                  <div className="rounded-xl bg-amber-50 border border-amber-200/90 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Use this only for missed punches, brownouts, or offline shifts. This log will be tagged{" "}
                      <strong>MANUAL ENTRY</strong> for supervisor verification.
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="manual-date" className="text-xs font-medium text-neutral-700">
                      Shift Date
                    </Label>
                    <Input
                      id="manual-date"
                      type="date"
                      required
                      value={manualDate}
                      onChange={(e) => setManualDate(e.target.value)}
                      className="h-10 rounded-xl border-neutral-200 bg-neutral-50/50"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <Label htmlFor="manual-am-in" className="text-[11px] font-medium text-neutral-600">
                        AM Time In
                      </Label>
                      <Input
                        id="manual-am-in"
                        type="time"
                        value={manualAmIn}
                        onChange={(e) => setManualAmIn(e.target.value)}
                        className="h-9 rounded-xl border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="manual-am-out" className="text-[11px] font-medium text-neutral-600">
                        AM Time Out
                      </Label>
                      <Input
                        id="manual-am-out"
                        type="time"
                        value={manualAmOut}
                        onChange={(e) => setManualAmOut(e.target.value)}
                        className="h-9 rounded-xl border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="manual-pm-in" className="text-[11px] font-medium text-neutral-600">
                        PM Time In
                      </Label>
                      <Input
                        id="manual-pm-in"
                        type="time"
                        value={manualPmIn}
                        onChange={(e) => setManualPmIn(e.target.value)}
                        className="h-9 rounded-xl border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="manual-pm-out" className="text-[11px] font-medium text-neutral-600">
                        PM Time Out
                      </Label>
                      <Input
                        id="manual-pm-out"
                        type="time"
                        value={manualPmOut}
                        onChange={(e) => setManualPmOut(e.target.value)}
                        className="h-9 rounded-xl border-neutral-200"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="manual-reason" className="text-xs font-medium text-neutral-700">
                      Reason for Manual Entry <span className="text-rose-500">*</span>
                    </Label>
                    <Textarea
                      id="manual-reason"
                      required
                      rows={2}
                      value={manualReason}
                      onChange={(e) => setManualReason(e.target.value)}
                      placeholder="e.g., No mobile signal at host office, or forgot to punch PM Time Out..."
                      className="resize-none rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white shadow-none"
                    />
                  </div>

                  <AttendanceEvidenceCapture
                    studentLabel={
                      studentProfile
                        ? `${studentProfile.studentNumber} • ${studentProfile.companyName}`
                        : "OJT Student"
                    }
                    value={capturedEvidence}
                    onChange={setCapturedEvidence}
                  />

                  <Button
                    type="submit"
                    disabled={submittingManual}
                    className="w-full h-10 rounded-xl bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    {submittingManual ? "Submitting Request..." : "Submit Flagged Manual Request"}
                  </Button>
                </form>
              )}
            </DialogContent>
          </Dialog>

          {/* My OJT Shift Schedule Modal */}
          <Dialog open={scheduleModalOpen} onOpenChange={setScheduleModalOpen}>
            <DialogContent className="sm:max-w-[460px]">
              <DialogHeader className="pr-8">
                <DialogTitle className="flex items-center gap-2 text-base font-semibold text-neutral-950">
                  <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <SlidersHorizontal className="w-4 h-4" />
                  </span>
                  My OJT Shift Schedule
                </DialogTitle>
                <DialogDescription className="text-xs text-neutral-500">
                  Set your host company&apos;s morning and afternoon hours so Live 1-Tap punches only open during your valid shift windows.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSaveSchedule} className="space-y-4">
                {/* Quick Presets */}
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-medium text-neutral-500 uppercase tracking-wider">
                    Quick Presets
                  </Label>
                  <div className="flex flex-wrap gap-1.5">
                    {SHIFT_PRESETS.map((preset) => {
                      const active =
                        schedAmIn === preset.scheduleAmIn &&
                        schedAmOut === preset.scheduleAmOut &&
                        schedPmIn === preset.schedulePmIn &&
                        schedPmOut === preset.schedulePmOut;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setSchedAmIn(preset.scheduleAmIn);
                            setSchedAmOut(preset.scheduleAmOut);
                            setSchedPmIn(preset.schedulePmIn);
                            setSchedPmOut(preset.schedulePmOut);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                            active
                              ? "bg-blue-600 text-white shadow-sm"
                              : "bg-[#EFF4FC] text-slate-700 hover:bg-blue-100 hover:text-blue-700"
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Morning Shift */}
                <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-neutral-800">Morning Shift (AM)</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="sched-am-in" className="text-[11px] text-neutral-600">
                        AM Time In
                      </Label>
                      <Input
                        id="sched-am-in"
                        type="time"
                        required
                        value={schedAmIn}
                        onChange={(e) => setSchedAmIn(e.target.value)}
                        className="h-9 rounded-xl bg-white border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="sched-am-out" className="text-[11px] text-neutral-600">
                        AM Time Out
                      </Label>
                      <Input
                        id="sched-am-out"
                        type="time"
                        required
                        value={schedAmOut}
                        onChange={(e) => setSchedAmOut(e.target.value)}
                        className="h-9 rounded-xl bg-white border-neutral-200"
                      />
                    </div>
                  </div>
                </div>

                {/* Afternoon Shift */}
                <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-neutral-800">Afternoon Shift (PM)</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="sched-pm-in" className="text-[11px] text-neutral-600">
                        PM Time In
                      </Label>
                      <Input
                        id="sched-pm-in"
                        type="time"
                        required
                        value={schedPmIn}
                        onChange={(e) => setSchedPmIn(e.target.value)}
                        className="h-9 rounded-xl bg-white border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="sched-pm-out" className="text-[11px] text-neutral-600">
                        PM Time Out
                      </Label>
                      <Input
                        id="sched-pm-out"
                        type="time"
                        required
                        value={schedPmOut}
                        onChange={(e) => setSchedPmOut(e.target.value)}
                        className="h-9 rounded-xl bg-white border-neutral-200"
                      />
                    </div>
                  </div>
                </div>

                {/* Live Validation & Allowed Windows Preview */}
                {(() => {
                  const draft: ShiftSchedule = {
                    scheduleAmIn: schedAmIn,
                    scheduleAmOut: schedAmOut,
                    schedulePmIn: schedPmIn,
                    schedulePmOut: schedPmOut,
                  };
                  const check = validateShiftSchedule(draft);
                  if (!check.valid) {
                    return (
                      <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{check.error}</span>
                      </div>
                    );
                  }
                  const windows = (["AM_IN", "AM_OUT", "PM_IN", "PM_OUT"] as const).map((k) =>
                    getPunchWindowBounds(k, draft)
                  );
                  return (
                    <div className="rounded-xl bg-blue-50/60 border border-blue-200/80 p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-blue-900">Allowed Live Punch Windows</span>
                        <span className="font-semibold text-blue-700 tabular-nums">
                          {fmtHours(check.expectedDailyMinutes)} / day
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-blue-900/80 tabular-nums">
                        {windows.map((w) => (
                          <div key={w.action} className="flex items-center justify-between gap-1">
                            <span className="font-medium text-blue-950">{w.shortLabel}:</span>
                            <span>
                              {w.windowStartLabel}–{w.windowEndLabel}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setScheduleModalOpen(false)}
                    className="h-9 rounded-xl border-neutral-200"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={savingSchedule}
                    className="h-9 rounded-xl px-4"
                  >
                    {savingSchedule ? "Saving..." : "Save Shift Schedule"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          {/* Polished Export DTR Modal */}
          <Dialog open={exportModalOpen} onOpenChange={setExportModalOpen}>
            <DialogContent>
              <DialogHeader className="pr-8">
                <DialogTitle className="flex items-center gap-2 text-base font-semibold text-neutral-950">
                  <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <QrCode className="w-4 h-4" />
                  </span>
                  Export Verifiable DTR
                </DialogTitle>
                <DialogDescription className="text-xs text-neutral-500">
                  Embeds a tamper-evident SHA-256 QR verification code &amp; supervisor signature.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="export-month" className="text-xs font-medium text-neutral-700">
                    Billing / OJT Month
                  </Label>
                  <Input
                    id="export-month"
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="h-10 rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-neutral-900/10 focus-visible:border-neutral-400 shadow-none"
                  />
                </div>

                {/* Visual Template Selector Cards */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-neutral-700">DTR Layout</Label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          id: "CSC48",
                          title: "CSC Form 48",
                          desc: "Official Civil Service sheet",
                        },
                        {
                          id: "SCHOOL",
                          title: "School Summary",
                          desc: "Includes daily task notes",
                        },
                      ] as const
                    ).map((opt) => {
                      const selected = template === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTemplate(opt.id)}
                          className={`p-3 rounded-xl border text-left transition-all ${
                            selected
                              ? "border-neutral-900 bg-neutral-900/[0.03] ring-1 ring-neutral-900"
                              : "border-neutral-200 hover:border-neutral-300 bg-white"
                          }`}
                        >
                          <div className="text-xs font-semibold text-neutral-900">{opt.title}</div>
                          <div className="text-[11px] text-neutral-500 mt-0.5">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Download Actions */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Button
                    onClick={() => handleExport("pdf")}
                    disabled={exporting !== null}
                    className="h-10 rounded-xl"
                  >
                    <Download className="w-4 h-4" />
                    {exporting === "pdf" ? "Generating..." : "Download PDF"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleExport("xlsx")}
                    disabled={exporting !== null}
                    className="h-10 rounded-xl border-neutral-200 hover:bg-neutral-50 text-neutral-900"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                    {exporting === "xlsx" ? "Generating..." : "Download Excel"}
                  </Button>
                </div>

                {/* Grouped Recent QR Verification Links */}
                {snapshots.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                      Recent QR Verification Links
                    </div>
                    <div className="rounded-xl border border-neutral-200/80 divide-y divide-neutral-100 bg-neutral-50/50 max-h-40 overflow-y-auto">
                      {snapshots.slice(0, 5).map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between px-3.5 py-2.5 text-xs hover:bg-white transition-colors"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-mono font-semibold text-neutral-900">
                              {s.verificationCode}
                            </span>
                            <span className="text-neutral-400 ml-2">
                              {s.month} &middot; {s.template}
                            </span>
                          </div>
                          <Link
                            href={`/verify/${s.verificationCode}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 font-medium shrink-0 ml-2"
                          >
                            Verify
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>

          {/* Evidence Lightbox Modal */}
          <Dialog
            open={Boolean(viewingEvidenceLog)}
            onOpenChange={(open) => !open && setViewingEvidenceLog(null)}
          >
            <DialogContent className="sm:max-w-lg">
              {viewingEvidenceLog && (
                <>
                  <DialogHeader className="pr-8">
                    <DialogTitle className="text-base font-semibold text-neutral-950">
                      Attendance Photo Proof ({viewingEvidenceLog.date})
                    </DialogTitle>
                    <DialogDescription className="text-xs text-neutral-500">
                      Watermarked verification image captured during attendance punch.
                    </DialogDescription>
                  </DialogHeader>

                  <div className="rounded-xl overflow-hidden border border-neutral-200 bg-neutral-950">
                    <img
                      src={`/api/attendance/${viewingEvidenceLog.id}/evidence`}
                      alt={`Attendance proof for ${viewingEvidenceLog.date}`}
                      className="w-full max-h-[360px] object-contain block"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                        viewingEvidenceLog.evidenceType === "CAMERA"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          viewingEvidenceLog.evidenceType === "CAMERA"
                            ? "bg-emerald-500"
                            : "bg-amber-500"
                        }`}
                      />
                      {viewingEvidenceLog.evidenceType === "CAMERA"
                        ? "Live Camera Capture"
                        : "Uploaded File"}
                    </span>
                    {viewingEvidenceLog.latitude && viewingEvidenceLog.longitude && (
                      <a
                        href={`https://maps.google.com/?q=${viewingEvidenceLog.latitude},${viewingEvidenceLog.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        View GPS on Map
                      </a>
                    )}
                  </div>
                  {viewingEvidenceLog.evidenceHash && (
                    <div className="text-[11px] font-mono text-neutral-400 truncate">
                      SHA-256: {viewingEvidenceLog.evidenceHash}
                    </div>
                  )}
                </>
              )}
            </DialogContent>
          </Dialog>
        </>
      )}

      {section === "reports" && (
        <>
          <div className="space-y-4">
            {/* Clean Full-Width Header Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
                    Narrative Reports
                  </h2>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-600 tabular-nums">
                    {reports.length} {reports.length === 1 ? "report" : "reports"} &middot;{" "}
                    {reports.filter((r) => r.status === "APPROVED").length} approved
                  </span>
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  Submit weekly, midterm, or final OJT narrative reports and track coordinator feedback.
                </p>
              </div>

              <Button onClick={() => setReportModalOpen(true)} className="h-9 rounded-lg px-4 shrink-0">
                <Upload className="w-4 h-4" />
                Upload Report
              </Button>
            </div>

            {/* Full-Width Clean Narrative Reports Table */}
            <Card className="overflow-hidden border-neutral-200/80">
              <Table>
                <TableHeader>
                  <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                    <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Report &amp; Feedback
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Type
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase hidden lg:table-cell">
                      Attachment
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Submitted
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Grade
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Status
                    </TableHead>
                    <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      File
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-neutral-100">
                  {reports.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="py-16 text-center">
                        <div className="flex flex-col items-center gap-2 text-neutral-500">
                          <FileText className="w-8 h-8 text-neutral-300" />
                          <p className="text-sm font-medium text-neutral-900">
                            No narrative reports uploaded yet
                          </p>
                          <p className="text-xs max-w-xs">
                            Click <strong>Upload Report</strong> above to submit your weekly, midterm, or final OJT report.
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    reports.map((r) => (
                      <TableRow key={r.id} className="hover:bg-neutral-50/70 transition-colors">
                        <TableCell className="py-4 pl-5 max-w-md">
                          <div className="font-medium text-neutral-900 text-sm">{r.title}</div>
                          {r.summary && (
                            <p className="text-xs text-neutral-500 mt-0.5 line-clamp-2">{r.summary}</p>
                          )}
                          {r.feedback && (
                            <div className="mt-2 inline-flex items-start gap-1.5 text-xs text-neutral-700 bg-neutral-100/80 px-2.5 py-1.5 rounded-lg">
                              <span className="font-semibold text-neutral-900 shrink-0">Feedback:</span>
                              <span>{r.feedback}</span>
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="py-4 whitespace-nowrap">
                          <span className="text-xs font-medium text-neutral-700">
                            {r.reportType === "WEEKLY"
                              ? `Weekly${r.weekNumber ? ` · Wk ${r.weekNumber}` : ""}`
                              : r.reportType === "MIDTERM"
                              ? "Midterm"
                              : "Final"}
                          </span>
                        </TableCell>
                        <TableCell className="py-4 text-xs text-neutral-500 max-w-[200px] truncate hidden lg:table-cell">
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <FileText className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                            <span className="truncate">{r.fileName}</span>
                          </span>
                        </TableCell>
                        <TableCell className="py-4 text-xs tabular-nums text-neutral-500 whitespace-nowrap">
                          {new Date(r.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </TableCell>
                        <TableCell className="py-4 whitespace-nowrap tabular-nums">
                          {r.grade !== null ? (
                            <span className="text-xs font-semibold text-neutral-900">
                              {r.grade}
                              <span className="text-neutral-400 font-normal">/100</span>
                            </span>
                          ) : (
                            <span className="text-xs text-neutral-300">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                              r.status === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700"
                                : r.status === "NEEDS_REVISION"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-indigo-50 text-indigo-700"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                r.status === "APPROVED"
                                  ? "bg-emerald-500"
                                  : r.status === "NEEDS_REVISION"
                                  ? "bg-rose-500"
                                  : "bg-indigo-500"
                              }`}
                            />
                            {r.status === "APPROVED"
                              ? "Approved"
                              : r.status === "NEEDS_REVISION"
                              ? "Needs Revision"
                              : "Submitted"}
                          </span>
                        </TableCell>
                        <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-8 rounded-lg border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                          >
                            <a href={`/api/reports/${r.id}/download`}>
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </a>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          </div>

          {/* Polished Upload Narrative Report Modal */}
          <Dialog open={reportModalOpen} onOpenChange={setReportModalOpen}>
            <DialogContent>
              <DialogHeader className="pr-8">
                <DialogTitle className="flex items-center gap-2 text-base font-semibold text-neutral-950">
                  <span className="w-7 h-7 rounded-lg bg-neutral-100 text-neutral-800 flex items-center justify-center">
                    <Upload className="w-4 h-4" />
                  </span>
                  Upload Narrative Report
                </DialogTitle>
                <DialogDescription className="text-xs text-neutral-500">
                  Attach a PDF, DOC, DOCX, or TXT file (max 10 MB) for coordinator review.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleReportUpload} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="report-title" className="text-xs font-medium text-neutral-700">
                    Report Title
                  </Label>
                  <Input
                    id="report-title"
                    required
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    placeholder="e.g., Week 2 Narrative & Accomplishment Report"
                    className="h-10 rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-neutral-900/10 focus-visible:border-neutral-400 shadow-none"
                  />
                </div>

                {/* Visual Report Type Pills + Optional Week # */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-neutral-700">Report Type</Label>
                  <div className="flex items-center gap-2">
                    <div className="grid grid-cols-3 gap-1.5 flex-1">
                      {(
                        [
                          { id: "WEEKLY", label: "Weekly" },
                          { id: "MIDTERM", label: "Midterm" },
                          { id: "FINAL", label: "Final" },
                        ] as const
                      ).map((opt) => {
                        const active = reportType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setReportType(opt.id)}
                            className={`h-9 rounded-xl border text-xs font-medium transition-all ${
                              active
                                ? "border-neutral-900 bg-neutral-900 text-white"
                                : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 hover:text-neutral-900"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                    {reportType === "WEEKLY" && (
                      <div className="w-20">
                        <Input
                          id="report-week"
                          type="number"
                          min={1}
                          max={52}
                          value={weekNumber}
                          onChange={(e) => setWeekNumber(e.target.value)}
                          placeholder="Wk #"
                          aria-label="Week number"
                          className="h-9 rounded-xl border-neutral-200 bg-neutral-50/50 text-center tabular-nums shadow-none"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="report-summary" className="text-xs font-medium text-neutral-700">
                    Key Takeaways <span className="text-neutral-400 font-normal">(optional)</span>
                  </Label>
                  <Textarea
                    id="report-summary"
                    rows={2}
                    value={reportSummary}
                    onChange={(e) => setReportSummary(e.target.value)}
                    placeholder="Summarize your accomplishments and learnings..."
                    className="resize-none rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-neutral-900/10 focus-visible:border-neutral-400 shadow-none"
                  />
                </div>

                {/* Custom Clean File Dropzone */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-neutral-700">Attachment</Label>
                  <label className="flex flex-col items-center justify-center gap-1.5 px-4 py-5 rounded-xl border border-dashed border-neutral-300 bg-neutral-50/60 hover:bg-neutral-100/70 hover:border-neutral-400 cursor-pointer transition text-center">
                    <Upload className="w-5 h-5 text-neutral-400" />
                    {reportFile ? (
                      <>
                        <span className="text-xs font-semibold text-neutral-900 max-w-full truncate px-2">
                          {reportFile.name}
                        </span>
                        <span className="text-[11px] text-neutral-500">
                          {(reportFile.size / 1024).toFixed(1)} KB &middot; Click to replace
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-medium text-neutral-700">
                          Click to choose a report file
                        </span>
                        <span className="text-[11px] text-neutral-400">
                          PDF, DOC, DOCX, or TXT up to 10 MB
                        </span>
                      </>
                    )}
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.doc,.docx,.txt"
                      onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <Button
                  type="submit"
                  disabled={uploadingReport}
                  className="w-full h-10 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white"
                >
                  {uploadingReport ? "Uploading..." : "Submit Narrative Report"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </>
      )}

      {section === "compliance" && (
        <div className="space-y-4">
          {/* Clean Full-Width Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
                  Pre-OJT Compliance
                </h2>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-600 tabular-nums">
                  {documents.length} / {COMPLIANCE_TYPES.length} uploaded &middot;{" "}
                  {documents.filter((d) => d.status === "VERIFIED").length} verified
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-1">
                Upload your required CHED &amp; school internship clearance documents for coordinator verification.
              </p>
            </div>

            <div className="w-full sm:w-48 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-neutral-500">
                <span>Clearance progress</span>
                <span className="tabular-nums text-neutral-900 font-semibold">
                  {Math.round((documents.length / COMPLIANCE_TYPES.length) * 100)}%
                </span>
              </div>
              <Progress
                value={(documents.length / COMPLIANCE_TYPES.length) * 100}
                className="h-1.5"
              />
            </div>
          </div>

          {/* Full-Width Clean Compliance Table */}
          <Card className="overflow-hidden border-neutral-200/80">
            <Table>
              <TableHeader>
                <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                  <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    Requirement
                  </TableHead>
                  <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase hidden md:table-cell">
                    Attachment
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
                {COMPLIANCE_TYPES.map((item) => {
                  const existing = documents.find((d) => d.docType === item.key);
                  return (
                    <TableRow
                      key={item.key}
                      className="hover:bg-neutral-50/70 transition-colors"
                    >
                      <TableCell className="py-4 pl-5">
                        <div className="flex items-start gap-3">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                              existing?.status === "VERIFIED"
                                ? "bg-emerald-50 text-emerald-600"
                                : existing
                                ? "bg-indigo-50 text-indigo-600"
                                : "bg-neutral-100 text-neutral-400"
                            }`}
                          >
                            {existing?.status === "VERIFIED" ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <FileText className="w-4 h-4" />
                            )}
                          </span>
                          <div>
                            <div className="font-medium text-neutral-900 text-sm">
                              {item.label}
                            </div>
                            <p className="text-xs text-neutral-400 mt-0.5">{item.hint}</p>
                            {existing?.remarks && (
                              <p className="text-xs text-neutral-600 mt-1 bg-neutral-100/80 inline-block px-2 py-0.5 rounded">
                                Note: {existing.remarks}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="py-4 text-xs text-neutral-500 max-w-[220px] truncate hidden md:table-cell">
                        {existing ? (
                          <span className="inline-flex items-center gap-1.5 text-neutral-700 truncate">
                            <FileText className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                            <span className="truncate">{existing.fileName}</span>
                          </span>
                        ) : (
                          <span className="text-neutral-300">—</span>
                        )}
                      </TableCell>

                      <TableCell className="py-4 whitespace-nowrap">
                        {existing ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                              existing.status === "VERIFIED"
                                ? "bg-emerald-50 text-emerald-700"
                                : existing.status === "REJECTED"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-indigo-50 text-indigo-700"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                existing.status === "VERIFIED"
                                  ? "bg-emerald-500"
                                  : existing.status === "REJECTED"
                                  ? "bg-rose-500"
                                  : "bg-indigo-500"
                              }`}
                            />
                            {existing.status === "VERIFIED"
                              ? "Verified"
                              : existing.status === "REJECTED"
                              ? "Rejected"
                              : "Uploaded"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-neutral-100 text-neutral-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-neutral-300" />
                            Not uploaded
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {existing && (
                            <Button
                              variant="ghost"
                              size="sm"
                              asChild
                              className="h-8 px-2.5 text-neutral-500 hover:text-neutral-900"
                            >
                              <a href={`/api/documents/${existing.id}/download`} title="Download file">
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-8 rounded-lg border-neutral-200 text-neutral-800 hover:bg-neutral-50"
                          >
                            <label className="cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-neutral-500" />
                              {uploadingDoc === item.key
                                ? "Uploading..."
                                : existing
                                ? "Replace"
                                : "Upload"}
                              <input
                                type="file"
                                className="hidden"
                                accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) handleComplianceUpload(item.key, f);
                                }}
                              />
                            </label>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}
    </div>
  );
}
