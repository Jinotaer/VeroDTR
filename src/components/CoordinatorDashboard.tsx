"use client";

import React, { useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Download,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ArrowRight,
  Users,
  FileText,
  FileSpreadsheet,
  QrCode,
  Eye,
  Search,
  X,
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
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { CoordinatorOverviewCharts } from "@/components/CoordinatorOverviewCharts";
import { useToast } from "@/components/ui/toast";

export type CoordinatorSection = "overview" | "students" | "reports" | "compliance" | "audit";

interface CoordinatorStudent {
  id: string;
  studentNumber: string;
  fullName: string;
  email: string;
  course: string;
  section: string;
  requiredHours: number;
  companyName: string;
  supervisorName: string;
  pendingAttendanceCount: number;
  submittedReportsCount: number;
  totalReportsCount: number;
  verifiedDocsCount: number;
  progress: {
    renderedMinutes: number;
    completionPercent: number;
    projectedFinishDate: string | null;
  };
}

interface ReportItem {
  id: string;
  title: string;
  reportType: string;
  weekNumber: number | null;
  fileName: string;
  summary: string | null;
  status: string;
  feedback: string | null;
  grade: number | null;
  createdAt: string;
  student: {
    studentNumber: string;
    course: string;
    user: { fullName: string };
    company: { name: string } | null;
  };
}

interface ComplianceDocItem {
  id: string;
  docType: string;
  fileName: string;
  status: string;
  remarks: string | null;
  student: {
    studentNumber: string;
    user: { fullName: string };
  };
}

interface DtrSnapshotItem {
  id: string;
  verificationCode: string;
  month: string;
  template: string;
  format: string;
  totalMinutes: number;
  createdAt: string;
  student: {
    user: { fullName: string };
  };
}

export function CoordinatorDashboard({
  section = "overview",
}: {
  section?: CoordinatorSection;
}) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const [students, setStudents] = useState<CoordinatorStudent[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [documents, setDocuments] = useState<ComplianceDocItem[]>([]);
  const [snapshots, setSnapshots] = useState<DtrSnapshotItem[]>([]);
  const [attendanceLogs, setAttendanceLogs] = useState<
    Array<{ date: string; renderedMinutes: number; entryMode?: string; status: string }>
  >([]);
  const { showNotice: setNotice } = useToast();

  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { feedback: string; grade: string }>
  >({});

  // In-system Report Review Modal state
  const [reportFilter, setReportFilter] = useState<"ALL" | "SUBMITTED" | "APPROVED" | "NEEDS_REVISION">("ALL");
  const [reportTypeFilter, setReportTypeFilter] = useState<"ALL" | "WEEKLY" | "MIDTERM" | "FINAL">("ALL");
  const [reportSearch, setReportSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [auditSearch, setAuditSearch] = useState("");
  const [auditTemplateFilter, setAuditTemplateFilter] = useState<"ALL" | "CSC48" | "SCHOOL">("ALL");
  const [activeReport, setActiveReport] = useState<ReportItem | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState<{
    kind: "pdf" | "text" | "unsupported";
    url?: string;
    text?: string;
    message?: string;
  } | null>(null);
  const [savingReview, setSavingReview] = useState(false);

  // Full-screen lightbox state for Compliance Documents
  const [activeDoc, setActiveDoc] = useState<ComplianceDocItem | null>(null);
  const [docPreviewLoading, setDocPreviewLoading] = useState(false);
  const [docPreviewData, setDocPreviewData] = useState<{
    kind: "pdf" | "image" | "text" | "unsupported";
    url?: string;
    text?: string;
    fileName?: string;
    message?: string;
  } | null>(null);

  async function openDocLightbox(doc: ComplianceDocItem) {
    setActiveDoc(doc);
    setDocPreviewData(null);
    setDocPreviewLoading(true);
    try {
      const res = await fetch(`/api/documents/${doc.id}/preview`);
      if (res.ok) {
        setDocPreviewData(await res.json());
      } else {
        setDocPreviewData({
          kind: "unsupported",
          fileName: doc.fileName,
          message: "Unable to load preview. Please download the file.",
        });
      }
    } catch {
      setDocPreviewData({
        kind: "unsupported",
        fileName: doc.fileName,
        message: "Unable to load preview. Please download the file.",
      });
    } finally {
      setDocPreviewLoading(false);
    }
  }

  useEffect(() => {
    if (!activeDoc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveDoc(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeDoc]);

  async function openReviewModal(report: ReportItem) {
    setActiveReport(report);
    setPreviewData(null);
    setPreviewLoading(true);
    try {
      const res = await fetch(`/api/reports/${report.id}/preview`);
      if (res.ok) {
        setPreviewData(await res.json());
      } else {
        setPreviewData({
          kind: "unsupported",
          message: "Unable to load preview. Please download the file.",
        });
      }
    } catch {
      setPreviewData({
        kind: "unsupported",
        message: "Unable to load preview. Please download the file.",
      });
    } finally {
      setPreviewLoading(false);
    }
  }

  const loadData = useCallback(async () => {
    const [stuRes, repRes, docRes, snapRes, attRes] = await Promise.all([
      fetch("/api/coordinator/students"),
      fetch("/api/reports"),
      fetch("/api/documents"),
      fetch("/api/dtr/snapshots"),
      fetch("/api/attendance"),
    ]);

    if (stuRes.ok) setStudents((await stuRes.json()).students || []);
    if (attRes.ok) setAttendanceLogs((await attRes.json()).logs || []);
    if (repRes.ok) {
      const list: ReportItem[] = (await repRes.json()).reports || [];
      setReports(list);
      setReviewDrafts((prev) => {
        const next = { ...prev };
        for (const r of list) {
          if (!next[r.id]) {
            next[r.id] = {
              feedback: r.feedback || "",
              grade: r.grade !== null ? String(r.grade) : "95",
            };
          }
        }
        return next;
      });
    }
    if (docRes.ok) setDocuments((await docRes.json()).documents || []);
    if (snapRes.ok) setSnapshots((await snapRes.json()).snapshots || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleReviewReport(id: string, status: "APPROVED" | "NEEDS_REVISION") {
    const draft = reviewDrafts[id] || { feedback: "", grade: "" };
    setSavingReview(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          feedback: draft.feedback || null,
          grade: status === "APPROVED" && draft.grade ? Number(draft.grade) : null,
        }),
      });
      if (res.ok) {
        setNotice({ type: "ok", text: `Report marked as ${status.replace("_", " ")}.` });
        setActiveReport(null);
        await loadData();
      } else {
        setNotice({ type: "err", text: "Failed to save report review." });
      }
    } finally {
      setSavingReview(false);
    }
  }

  async function handleVerifyDoc(id: string, status: "VERIFIED" | "REJECTED") {
    setNotice(null);
    const res = await fetch(`/api/documents/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        remarks: status === "VERIFIED" ? "Verified by OJT Coordinator" : "Please re-upload a clearer copy",
      }),
    });
    if (res.ok) {
      setNotice({ type: "ok", text: `Compliance document marked as ${status}.` });
      await loadData();
    }
  }

  const avgCompletion =
    students.length > 0
      ? Math.round(
          (students.reduce((acc, s) => acc + s.progress.completionPercent, 0) / students.length) * 10
        ) / 10
      : 0;
  const pendingReportsCount = reports.filter((r) => r.status === "SUBMITTED").length;

  return (
    <div className="space-y-6">
      {section === "overview" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
                Coordinator Overview
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                Monitor OJT cohort progress, pending narrative reports, and verifiable DTR exports.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <Button asChild className="h-9 rounded-lg px-4">
                <Link href="/coordinator/reports">
                  <FileText className="w-4 h-4" />
                  Narrative Reports
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-9 rounded-lg px-4 border-neutral-200 text-neutral-800 hover:bg-neutral-50"
              >
                <Link href="/coordinator/students">
                  <Users className="w-4 h-4" />
                  Students
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="border-neutral-200/80">
              <CardContent className="p-5">
                <div className="text-[13px] font-medium text-neutral-500">Enrolled Students</div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {students.length}
                </div>
                <div className="mt-3 text-xs text-neutral-400">Active OJT interns</div>
              </CardContent>
            </Card>
            <Card className="border-neutral-200/80">
              <CardContent className="p-5">
                <div className="text-[13px] font-medium text-neutral-500">Average Completion</div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {avgCompletion}
                  <span className="text-base font-normal text-neutral-400 ml-0.5">%</span>
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-xs">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                    On track
                  </span>
                  <span className="text-neutral-400">cohort average</span>
                </div>
              </CardContent>
            </Card>
            <Card className="border-neutral-200/80">
              <CardContent className="p-5">
                <div className="text-[13px] font-medium text-neutral-500">Awaiting Review</div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {pendingReportsCount}
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-xs">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                    Narrative reports
                  </span>
                </div>
              </CardContent>
            </Card>
            <Card className="border-neutral-200/80">
              <CardContent className="p-5">
                <div className="text-[13px] font-medium text-neutral-500">Verifiable DTR Exports</div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight tabular-nums text-neutral-950">
                  {snapshots.length}
                </div>
                <div className="mt-3 text-xs text-neutral-400">QR-authenticated snapshots</div>
              </CardContent>
            </Card>
          </div>

          {/* Coordinator-Specific Analytics: 14-Day Attendance Trend + Intern Progress & Pipelines */}
          <CoordinatorOverviewCharts
            students={students}
            reports={reports}
            documents={documents}
            attendanceLogs={attendanceLogs}
          />

          {/* Recent Submissions Table */}
          <Card className="overflow-hidden border-neutral-200/80">
            <CardHeader className="border-b border-neutral-100 flex-row items-center justify-between space-y-0 py-4">
              <div>
                <CardTitle className="text-[15px] font-semibold text-neutral-900">
                  Recent Narrative Submissions
                </CardTitle>
                <CardDescription className="mt-0.5">
                  Latest student reports ready for inline review and grading
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                asChild
                className="text-neutral-600 hover:text-neutral-900"
              >
                <Link href="/coordinator/reports">
                  View all
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                  <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    Student
                  </TableHead>
                  <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    Report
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
                {reports.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-10 text-center text-xs text-neutral-400">
                      No narrative reports submitted yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  reports.slice(0, 5).map((r) => (
                    <TableRow key={r.id} className="hover:bg-neutral-50/70 transition-colors">
                      <TableCell className="py-3.5 pl-5 font-medium text-sm text-neutral-900 whitespace-nowrap">
                        {r.student.user.fullName}
                      </TableCell>
                      <TableCell className="py-3.5 max-w-sm">
                        <div className="text-sm font-medium text-neutral-800 truncate">
                          {r.title}
                        </div>
                        <div className="text-xs text-neutral-400 truncate">{r.fileName}</div>
                      </TableCell>
                      <TableCell className="py-3.5 whitespace-nowrap">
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
                            ? "Revision"
                            : "Pending"}
                        </span>
                      </TableCell>
                      <TableCell className="py-3.5 pr-5 text-right whitespace-nowrap">
                        <Button size="sm" variant="outline" asChild className="h-8 rounded-lg border-neutral-200">
                          <Link href={`/coordinator/reports/${r.id}`}>
                            <Eye className="w-3.5 h-3.5" />
                            Review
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
      )}

      {section === "students" && (() => {
        const sq = studentSearch.trim().toLowerCase();
        const filteredStudents = students.filter((s) => {
          if (!sq) return true;
          return (
            s.fullName.toLowerCase().includes(sq) ||
            s.studentNumber.toLowerCase().includes(sq) ||
            s.course.toLowerCase().includes(sq) ||
            s.companyName.toLowerCase().includes(sq)
          );
        });
        const initialsOf = (name: string) => {
          const parts = name.trim().split(/\s+/);
          if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
          return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
        };

        return (
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl font-semibold tracking-tight text-neutral-950">Students</h2>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-600 tabular-nums">
                  {students.length} enrolled
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-1">
                Live OJT progress, projected completion dates, and official CSC Form 48 exports.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search
                  className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search student, ID, or company..."
                  className="w-full h-10 pl-9 pr-8 rounded-xl border border-neutral-200 bg-white shadow-sm text-[13px] text-neutral-900 placeholder:text-neutral-500 hover:border-blue-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                />
                {studentSearch && (
                  <button
                    type="button"
                    onClick={() => setStudentSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-400 hover:text-neutral-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                asChild
                className="h-10 rounded-xl border-neutral-200 bg-white shadow-sm text-neutral-800 hover:bg-neutral-50 px-3.5 self-start sm:self-auto"
              >
                <a href="/api/coordinator/students/export">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 mr-1.5" />
                  Export Masterlist (.xlsx)
                </a>
              </Button>
            </div>

            <Card className="overflow-hidden border-neutral-200/80">
              <Table>
                <TableHeader>
                  <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                    <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Student
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Host Company &amp; Supervisor
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Hours Progress
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Projected Finish
                    </TableHead>
                    <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      DTR Export
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-neutral-100">
                  {filteredStudents.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-14 text-center text-xs text-neutral-500">
                        No students match &ldquo;{studentSearch}&rdquo;.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredStudents.map((s) => (
                      <TableRow key={s.id} className="hover:bg-neutral-50/70 transition-colors">
                        <TableCell className="py-4 pl-5">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold flex items-center justify-center shrink-0">
                              {initialsOf(s.fullName)}
                            </span>
                            <div>
                              <div className="font-medium text-neutral-900 text-sm">{s.fullName}</div>
                              <div className="text-xs text-neutral-400 mt-0.5">
                                <span className="font-mono">{s.studentNumber}</span> &middot;{" "}
                                {s.course} ({s.section})
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-4">
                          <div className="text-sm font-medium text-neutral-800">{s.companyName}</div>
                          <div className="text-xs text-neutral-400 mt-0.5">{s.supervisorName}</div>
                        </TableCell>
                        <TableCell className="py-4 min-w-[200px]">
                          <div className="flex justify-between text-xs font-medium tabular-nums">
                            <span className="text-neutral-700">
                              {(s.progress.renderedMinutes / 60).toFixed(1)} / {s.requiredHours} hrs
                            </span>
                            <span className="text-neutral-900 font-semibold">
                              {s.progress.completionPercent}%
                            </span>
                          </div>
                          <Progress value={s.progress.completionPercent} className="mt-1.5 h-1.5" />
                        </TableCell>
                        <TableCell className="py-4 text-xs tabular-nums text-neutral-600 whitespace-nowrap">
                          {s.progress.projectedFinishDate
                            ? new Date(s.progress.projectedFinishDate + "T00:00:00").toLocaleDateString(
                                "en-US",
                                { month: "short", day: "numeric", year: "numeric" }
                              )
                            : "—"}
                        </TableCell>
                        <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              asChild
                              className="h-8 rounded-lg border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                            >
                              <a
                                href={`/api/dtr/export?month=${currentMonth}&format=pdf&template=CSC48&studentId=${s.id}`}
                              >
                                <Download className="w-3.5 h-3.5" />
                                PDF
                              </a>
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              asChild
                              className="h-8 rounded-lg border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                            >
                              <a
                                href={`/api/dtr/export?month=${currentMonth}&format=xlsx&template=CSC48&studentId=${s.id}`}
                              >
                                Excel
                              </a>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </Card>
          </div>
        );
      })()}

      {section === "reports" && (
        <>
          <div className="space-y-5">
            {/* Clean Page Heading */}
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
                Narrative Reports
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                Review student submissions inline, download attachments, and record grades.
              </p>
            </div>

            {/* Balanced Full-Width Filter & Search Toolbar */}
            {(() => {
              const counts = {
                ALL: reports.length,
                SUBMITTED: reports.filter((r) => r.status === "SUBMITTED").length,
                APPROVED: reports.filter((r) => r.status === "APPROVED").length,
                NEEDS_REVISION: reports.filter((r) => r.status === "NEEDS_REVISION").length,
              };
              const hasActiveFilters =
                reportFilter !== "ALL" ||
                reportTypeFilter !== "ALL" ||
                reportSearch.trim() !== "";

              return (
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                  {/* Left: Counted Segmented Status Filter */}
                  <div
                    role="tablist"
                    aria-label="Filter narrative reports by status"
                    className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-neutral-100/90 p-1 border border-neutral-200/70 self-start"
                  >
                    {(
                      [
                        { id: "ALL", label: "All", count: counts.ALL },
                        { id: "SUBMITTED", label: "Pending", count: counts.SUBMITTED },
                        { id: "APPROVED", label: "Approved", count: counts.APPROVED },
                        { id: "NEEDS_REVISION", label: "Revision", count: counts.NEEDS_REVISION },
                      ] as const
                    ).map((tab) => {
                      const active = reportFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          aria-selected={active}
                          type="button"
                          onClick={() => setReportFilter(tab.id)}
                          className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/20 ${
                            active
                              ? "bg-white text-neutral-950 shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-neutral-900/5"
                              : "text-neutral-600 hover:text-neutral-950 hover:bg-white/50"
                          }`}
                        >
                          {tab.id === "SUBMITTED" && tab.count > 0 && (
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />
                          )}
                          <span>{tab.label}</span>
                          <span
                            className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                              active
                                ? "bg-neutral-100 text-neutral-800 font-semibold"
                                : "text-neutral-500"
                            }`}
                          >
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Right: Search Input + Type Filter + Reset */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full xl:w-auto">
                    <div className="relative flex-1 sm:flex-initial sm:w-72">
                      <Search
                        className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        strokeWidth={1.75}
                      />
                      <input
                        type="text"
                        value={reportSearch}
                        onChange={(e) => setReportSearch(e.target.value)}
                        placeholder="Search student, title, or file..."
                        aria-label="Search narrative reports"
                        className="w-full h-10 pl-9 pr-8 rounded-xl border border-neutral-200 bg-white shadow-sm text-[13px] text-neutral-900 placeholder:text-neutral-500 hover:border-blue-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                      />
                      {reportSearch && (
                        <button
                          type="button"
                          onClick={() => setReportSearch("")}
                          aria-label="Clear search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-400 hover:text-neutral-800 hover:bg-neutral-100 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="relative shrink-0">
                      <SlidersHorizontal
                        className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        strokeWidth={1.75}
                      />
                      <select
                        aria-label="Filter by report type"
                        value={reportTypeFilter}
                        onChange={(e) =>
                          setReportTypeFilter(
                            e.target.value as "ALL" | "WEEKLY" | "MIDTERM" | "FINAL"
                          )
                        }
                        className="h-10 pl-8 pr-8 rounded-xl border border-neutral-200 bg-white text-[13px] font-medium text-neutral-700 hover:border-neutral-300 focus:outline-none focus:border-neutral-900 focus:ring-2 focus:ring-neutral-900/10 transition cursor-pointer"
                      >
                        <option value="ALL">All types</option>
                        <option value="WEEKLY">Weekly</option>
                        <option value="MIDTERM">Midterm</option>
                        <option value="FINAL">Final</option>
                      </select>
                    </div>

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setReportFilter("ALL");
                          setReportTypeFilter("ALL");
                          setReportSearch("");
                        }}
                        className="h-10 px-3 rounded-xl text-xs font-medium text-neutral-600 hover:text-neutral-950 hover:bg-neutral-100 transition shrink-0"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Full-Width Clean Narrative Reports Table */}
            <Card className="overflow-hidden border-neutral-200/80">
              <Table>
                <TableHeader>
                  <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                    <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Student
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Report &amp; File
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                      Type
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
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-neutral-100">
                  {(() => {
                    const q = reportSearch.trim().toLowerCase();
                    const filtered = reports.filter((r) => {
                      if (reportFilter !== "ALL" && r.status !== reportFilter) return false;
                      if (reportTypeFilter !== "ALL" && r.reportType !== reportTypeFilter)
                        return false;
                      if (!q) return true;
                      return (
                        r.title.toLowerCase().includes(q) ||
                        r.student.user.fullName.toLowerCase().includes(q) ||
                        r.fileName.toLowerCase().includes(q)
                      );
                    });

                    if (filtered.length === 0) {
                      return (
                        <TableRow>
                          <TableCell colSpan={7} className="py-16 text-center">
                            <div className="flex flex-col items-center gap-2.5 text-neutral-500">
                              <FileText className="w-8 h-8 text-neutral-300" />
                              <p className="text-sm font-medium text-neutral-900">
                                No matching narrative reports
                              </p>
                              <p className="text-xs max-w-xs">
                                No submissions match your current search or filter criteria.
                              </p>
                              {(reportFilter !== "ALL" ||
                                reportTypeFilter !== "ALL" ||
                                reportSearch.trim() !== "") && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setReportFilter("ALL");
                                    setReportTypeFilter("ALL");
                                    setReportSearch("");
                                  }}
                                  className="mt-1 h-8 rounded-lg border-neutral-200 text-xs"
                                >
                                  Clear filters
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    }

                    return filtered.map((r) => (
                      <TableRow key={r.id} className="hover:bg-neutral-50/70 transition-colors">
                        <TableCell className="py-4 pl-5 whitespace-nowrap">
                          <div className="font-medium text-neutral-900 text-sm">
                            {r.student.user.fullName}
                          </div>
                          <div className="text-[11px] font-mono text-neutral-400 mt-0.5">
                            {r.student.studentNumber}
                          </div>
                        </TableCell>
                        <TableCell className="py-4 max-w-sm">
                          <div className="font-medium text-neutral-900 text-sm truncate">
                            {r.title}
                          </div>
                          <div className="text-xs text-neutral-400 mt-0.5 flex items-center gap-1.5 truncate">
                            <FileText className="w-3 h-3 shrink-0" />
                            <span className="truncate">{r.fileName}</span>
                          </div>
                        </TableCell>
                        <TableCell className="py-4 text-xs text-neutral-600 whitespace-nowrap">
                          {r.reportType === "WEEKLY"
                            ? `Weekly${r.weekNumber ? ` · Wk ${r.weekNumber}` : ""}`
                            : r.reportType === "MIDTERM"
                            ? "Midterm"
                            : "Final"}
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
                              ? "Revision"
                              : "Pending"}
                          </span>
                        </TableCell>
                        <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-2">
                            <Button size="sm" asChild className="h-8 rounded-lg px-3">
                              <Link href={`/coordinator/reports/${r.id}`}>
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
                              <a href={`/api/reports/${r.id}/download`} title="Download file">
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ));
                  })()}
                </TableBody>
              </Table>
            </Card>
          </div>
        </>
      )}

      {section === "compliance" && (
        <div className="space-y-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
                Compliance Documents
              </h2>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-600 tabular-nums">
                {documents.length} uploaded
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              Verify student MOA, endorsement, medical, and parental consent documents.
            </p>
          </div>

          <Card className="overflow-hidden border-neutral-200/80">
            <Table>
              <TableHeader>
                <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                  <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    Student
                  </TableHead>
                  <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    Document &amp; File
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
                {documents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="py-16 text-center text-xs text-neutral-400">
                      No pre-OJT compliance documents uploaded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  documents.map((d) => (
                    <TableRow key={d.id} className="hover:bg-neutral-50/70 transition-colors">
                      <TableCell className="py-4 pl-5 font-medium text-neutral-900 text-sm whitespace-nowrap">
                        {d.student.user.fullName}
                      </TableCell>
                      <TableCell className="py-4">
                        <div className="text-sm font-medium text-neutral-900">{d.docType}</div>
                        <div className="text-xs text-neutral-400 mt-0.5">{d.fileName}</div>
                      </TableCell>
                      <TableCell className="py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                            d.status === "VERIFIED"
                              ? "bg-emerald-50 text-emerald-700"
                              : d.status === "REJECTED"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-indigo-50 text-indigo-700"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              d.status === "VERIFIED"
                                ? "bg-emerald-500"
                                : d.status === "REJECTED"
                                ? "bg-rose-500"
                                : "bg-indigo-500"
                            }`}
                          />
                          {d.status === "VERIFIED"
                            ? "Verified"
                            : d.status === "REJECTED"
                            ? "Rejected"
                            : "Uploaded"}
                        </span>
                      </TableCell>
                      <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openDocLightbox(d)}
                            className="h-8 rounded-lg border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                            title="Preview document"
                          >
                            <Eye className="w-3.5 h-3.5 mr-1" />
                            Preview
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-8 rounded-lg border-neutral-200 text-neutral-700"
                            title="Download document"
                          >
                            <a href={`/api/documents/${d.id}/download`}>
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          </Button>
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() => handleVerifyDoc(d.id, "VERIFIED")}
                            className="h-8 rounded-lg"
                          >
                            Verify
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleVerifyDoc(d.id, "REJECTED")}
                            className="h-8 rounded-lg border-rose-200 text-rose-700 hover:bg-rose-50"
                          >
                            Reject
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {section === "audit" && (() => {
        const aq = auditSearch.trim().toLowerCase();
        const filteredSnapshots = snapshots.filter((s) => {
          if (auditTemplateFilter !== "ALL" && s.template !== auditTemplateFilter) return false;
          if (!aq) return true;
          return (
            s.verificationCode.toLowerCase().includes(aq) ||
            s.student.user.fullName.toLowerCase().includes(aq) ||
            s.month.toLowerCase().includes(aq)
          );
        });

        return (
          <div className="space-y-5">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
                DTR QR Audit Trail
              </h2>
              <p className="text-xs text-neutral-500 mt-1">
                Cryptographic SHA-256 verification records for every exported Daily Time Record.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div
                role="tablist"
                className="inline-flex items-center gap-1 rounded-xl bg-neutral-100/90 p-1 border border-neutral-200/70 self-start"
              >
                {(
                  [
                    { id: "ALL", label: "All", count: snapshots.length },
                    {
                      id: "CSC48",
                      label: "CSC Form 48",
                      count: snapshots.filter((s) => s.template === "CSC48").length,
                    },
                    {
                      id: "SCHOOL",
                      label: "School Summary",
                      count: snapshots.filter((s) => s.template === "SCHOOL").length,
                    },
                  ] as const
                ).map((tab) => {
                  const active = auditTemplateFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => setAuditTemplateFilter(tab.id)}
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
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search DTR code or student..."
                  className="w-full h-10 pl-9 pr-8 rounded-xl border border-neutral-200 bg-white shadow-sm text-[13px] text-neutral-900 placeholder:text-neutral-500 hover:border-blue-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
                />
                {auditSearch && (
                  <button
                    type="button"
                    onClick={() => setAuditSearch("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-400 hover:text-neutral-800"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <Card className="overflow-hidden border-neutral-200/80">
              <Table>
                <TableHeader>
                  <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                    <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Verification Code
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Student
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Period &amp; Format
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Exported Hours
                    </TableHead>
                    <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase hidden md:table-cell">
                      Generated
                    </TableHead>
                    <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                      Verify
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-neutral-100">
                  {filteredSnapshots.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-16 text-center text-xs text-neutral-400">
                        No DTR export snapshots match your filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredSnapshots.map((s) => (
                      <TableRow key={s.id} className="hover:bg-neutral-50/70 transition-colors">
                        <TableCell className="py-4 pl-5 whitespace-nowrap">
                          <span className="font-mono text-xs font-semibold text-neutral-900 bg-neutral-100 px-2 py-1 rounded-md">
                            {s.verificationCode}
                          </span>
                        </TableCell>
                        <TableCell className="py-4 font-medium text-sm text-neutral-900 whitespace-nowrap">
                          {s.student.user.fullName}
                        </TableCell>
                        <TableCell className="py-4 text-xs text-neutral-600 whitespace-nowrap">
                          <span className="tabular-nums font-medium">{s.month}</span>
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-md bg-neutral-100 text-[11px] font-medium text-neutral-600">
                            {s.template} &middot; {s.format}
                          </span>
                        </TableCell>
                        <TableCell className="py-4 font-semibold text-xs tabular-nums text-neutral-900 whitespace-nowrap">
                          {(s.totalMinutes / 60).toFixed(1)} hrs
                        </TableCell>
                        <TableCell className="py-4 text-xs tabular-nums text-neutral-400 whitespace-nowrap hidden md:table-cell">
                          {new Date(s.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </TableCell>
                        <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-8 rounded-lg border-neutral-200 text-neutral-700 hover:bg-neutral-50"
                          >
                            <Link href={`/verify/${s.verificationCode}`} target="_blank">
                              Verify
                              <ExternalLink className="w-3.5 h-3.5" />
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
      })()}

      {activeDoc &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-neutral-950/95 flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={`Preview ${activeDoc.fileName}`}
          >
            {/* Top Lightbox Toolbar */}
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 h-14 border-b border-white/10 bg-neutral-950/90 shrink-0">
              <div className="min-w-0 flex items-center gap-3">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-600/20 text-blue-300 border border-blue-500/30 shrink-0">
                  {activeDoc.docType}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{activeDoc.fileName}</p>
                  <p className="text-[11px] text-neutral-400 truncate">
                    {activeDoc.student.user.fullName}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant="success"
                  onClick={async () => {
                    await handleVerifyDoc(activeDoc.id, "VERIFIED");
                    setActiveDoc(null);
                  }}
                  className="h-8 rounded-lg text-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                  Verify
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await handleVerifyDoc(activeDoc.id, "REJECTED");
                    setActiveDoc(null);
                  }}
                  className="h-8 rounded-lg text-xs border-rose-400/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 hover:text-white"
                >
                  <AlertCircle className="w-3.5 h-3.5 mr-1" />
                  Reject
                </Button>
                <a
                  href={`/api/documents/${activeDoc.id}/download`}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setActiveDoc(null)}
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
                  aria-label="Close preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Edge-to-Edge Document Preview Canvas */}
            <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-auto">
              {docPreviewLoading ? (
                <div className="text-sm text-neutral-300">Loading document preview...</div>
              ) : docPreviewData?.kind === "pdf" && docPreviewData.url ? (
                <iframe
                  src={`${docPreviewData.url}#view=FitH`}
                  title={activeDoc.fileName}
                  className="w-full h-full border-0 bg-neutral-900"
                />
              ) : docPreviewData?.kind === "image" && docPreviewData.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={docPreviewData.url}
                  alt={activeDoc.fileName}
                  className="max-w-full max-h-full object-contain p-4"
                />
              ) : docPreviewData?.kind === "text" ? (
                <div className="w-full max-w-4xl h-full overflow-y-auto p-6 sm:p-10">
                  <div className="bg-white text-neutral-900 rounded-xl p-6 sm:p-10 shadow-2xl whitespace-pre-wrap text-sm leading-relaxed font-sans">
                    {docPreviewData.text}
                  </div>
                </div>
              ) : (
                <div className="text-center max-w-md px-6 space-y-4">
                  <FileText className="w-10 h-10 text-neutral-400 mx-auto" />
                  <p className="text-sm text-neutral-300">
                    {docPreviewData?.message || "Inline preview is not available for this file."}
                  </p>
                  <a
                    href={`/api/documents/${activeDoc.id}/download`}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download {activeDoc.fileName}
                  </a>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
