"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Download,
  FileText,
  CheckCircle2,
  AlertCircle,
  Building2,
  GraduationCap,
  Calendar,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface ReportDetail {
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
  reviewedAt: string | null;
  reviewedByName: string | null;
  student: {
    fullName: string;
    email: string;
    studentNumber: string;
    course: string;
    section: string;
    companyName: string;
  };
}

export function CoordinatorReportReview({
  initialReport,
}: {
  initialReport: ReportDetail;
}) {
  const [report, setReport] = useState<ReportDetail>(initialReport);
  const [grade, setGrade] = useState(
    initialReport.grade !== null ? String(initialReport.grade) : "95"
  );
  const [feedback, setFeedback] = useState(initialReport.feedback || "");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewData, setPreviewData] = useState<{
    kind: "pdf" | "text" | "unsupported";
    url?: string;
    text?: string;
    message?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setPreviewLoading(true);
    fetch(`/api/reports/${report.id}/preview`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        setPreviewData(
          data || {
            kind: "unsupported",
            message: "Unable to load preview. Please download the file.",
          }
        );
      })
      .catch(() => {
        if (!active) return;
        setPreviewData({
          kind: "unsupported",
          message: "Unable to load preview. Please download the file.",
        });
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [report.id]);

  async function handleSaveReview(status: "APPROVED" | "NEEDS_REVISION") {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          feedback: feedback.trim() || null,
          grade: status === "APPROVED" && grade !== "" ? Number(grade) : null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setNotice({ type: "err", text: err.error || "Failed to save evaluation." });
        return;
      }
      const { report: updated } = await res.json();
      setReport((prev) => ({
        ...prev,
        status: updated.status,
        feedback: updated.feedback,
        grade: updated.grade,
        reviewedAt: updated.reviewedAt || new Date().toISOString(),
      }));
      setNotice({
        type: "ok",
        text:
          status === "APPROVED"
            ? "Narrative report approved and grade saved."
            : "Revision request sent to the student.",
      });
    } finally {
      setSaving(false);
    }
  }

  const typeLabel =
    report.reportType === "WEEKLY"
      ? `Weekly${report.weekNumber ? ` · Week ${report.weekNumber}` : ""}`
      : report.reportType === "MIDTERM"
      ? "Midterm Report"
      : "Final Report";

  return (
    <div className="flex flex-col gap-5 xl:h-[calc(100vh-140px)] xl:overflow-hidden">
      {/* Top Navigation & Document Header */}
      <div className="space-y-3 shrink-0">
        <Link
          href="/coordinator/reports"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-900 transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Narrative Reports
        </Link>

        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-neutral-950">
                {report.title}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                  report.status === "APPROVED"
                    ? "bg-emerald-50 text-emerald-700"
                    : report.status === "NEEDS_REVISION"
                    ? "bg-rose-50 text-rose-700"
                    : "bg-indigo-50 text-indigo-700"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    report.status === "APPROVED"
                      ? "bg-emerald-500"
                      : report.status === "NEEDS_REVISION"
                      ? "bg-rose-500"
                      : "bg-indigo-500"
                  }`}
                />
                {report.status === "APPROVED"
                  ? "Approved"
                  : report.status === "NEEDS_REVISION"
                  ? "Needs Revision"
                  : "Pending Review"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-500">
              <span className="inline-flex items-center gap-1.5 font-medium text-neutral-800">
                <GraduationCap className="w-3.5 h-3.5 text-neutral-400" />
                {report.student.fullName}
                <span className="font-mono text-neutral-400 font-normal">
                  ({report.student.studentNumber})
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-neutral-400" />
                {report.student.companyName}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                {typeLabel} &middot; Submitted{" "}
                {new Date(report.createdAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
          </div>

          <Button
            variant="outline"
            asChild
            className="h-9 rounded-xl border-neutral-200 text-neutral-800 hover:bg-neutral-50 shrink-0"
          >
            <a href={`/api/reports/${report.id}/download`}>
              <Download className="w-4 h-4" />
              Download File
            </a>
          </Button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-sm flex items-center justify-between gap-3 ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {notice.text}
          </span>
          {notice.type === "ok" && (
            <Link
              href="/coordinator/reports"
              className="text-xs font-semibold underline underline-offset-2 shrink-0"
            >
              Return to list &rarr;
            </Link>
          )}
        </div>
      )}

      {/* Full-Width Two-Column Reader (Scrollable) & Fixed Evaluation Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 flex-1 min-h-0">
        {/* Left: Independent Scrollable Document Reader */}
        <div className="xl:col-span-8 flex flex-col gap-4 min-h-0">
          {report.summary && (
            <Card className="border-neutral-200/80 shadow-none shrink-0">
              <CardContent className="p-4 sm:p-5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-1.5">
                  Student Summary
                </div>
                <p className="text-sm text-neutral-700 leading-relaxed">{report.summary}</p>
              </CardContent>
            </Card>
          )}

          <Card className="overflow-hidden border-neutral-200/80 shadow-none flex flex-col flex-1 min-h-[420px] xl:min-h-0">
            <div className="px-5 py-3 border-b border-neutral-100 bg-neutral-50/80 flex items-center justify-between gap-3 text-xs shrink-0">
              <span className="flex items-center gap-2 font-medium text-neutral-700 min-w-0 truncate">
                <FileText className="w-4 h-4 text-neutral-400 shrink-0" />
                <span className="truncate">{report.fileName}</span>
                <span className="text-neutral-400 font-normal shrink-0">
                  ({report.fileSize < 1024 ? `${report.fileSize} B` : `${(report.fileSize / 1024).toFixed(1)} KB`})
                </span>
              </span>
              <span className="text-[11px] font-medium uppercase tracking-wider text-neutral-400 shrink-0">
                Document Preview
              </span>
            </div>

            {previewLoading ? (
              <div className="flex-1 flex items-center justify-center text-xs text-neutral-400">
                Loading document preview...
              </div>
            ) : previewData?.kind === "pdf" && previewData.url ? (
              <iframe
                src={previewData.url}
                title={report.fileName}
                className="w-full flex-1 border-0 bg-neutral-100"
              />
            ) : previewData?.kind === "text" ? (
              <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-white">
                <article className="max-w-[72ch] text-[14px] text-neutral-800 leading-7 whitespace-pre-wrap font-sans">
                  {previewData.text}
                </article>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center gap-3">
                <FileText className="w-10 h-10 text-neutral-300" />
                <p className="text-sm font-medium text-neutral-900">
                  Preview unavailable for this file
                </p>
                <p className="text-xs text-neutral-500 max-w-sm">
                  {previewData?.message ||
                    "Inline preview is not supported for this file format."}
                </p>
                <Button variant="outline" size="sm" asChild className="mt-1">
                  <a href={`/api/reports/${report.id}/download`}>
                    <Download className="w-4 h-4" />
                    Download to View
                  </a>
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Right: Fixed Coordinator Evaluation Panel */}
        <div className="xl:col-span-4 xl:overflow-y-auto">
          <Card className="border-neutral-200/80 shadow-none">
            <CardContent className="p-5 sm:p-6 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-neutral-950">Coordinator Evaluation</h3>
                <p className="text-xs text-neutral-500 mt-1">
                  Assign a score and write feedback for {report.student.fullName}.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="page-review-grade" className="text-xs font-medium text-neutral-700">
                  Grade (0–100)
                </Label>
                <Input
                  id="page-review-grade"
                  type="number"
                  min={0}
                  max={100}
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="h-10 rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white shadow-none tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="page-review-feedback" className="text-xs font-medium text-neutral-700">
                  Feedback / Revision Notes
                </Label>
                <Textarea
                  id="page-review-feedback"
                  rows={6}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Write constructive feedback or list required revisions..."
                  className="resize-none rounded-xl border-neutral-200 bg-neutral-50/50 focus-visible:bg-white shadow-none"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-neutral-100">
                <Button
                  disabled={saving}
                  onClick={() => handleSaveReview("APPROVED")}
                  className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? "Saving..." : "Approve & Save Grade"}
                </Button>
                <Button
                  variant="outline"
                  disabled={saving}
                  onClick={() => handleSaveReview("NEEDS_REVISION")}
                  className="w-full h-10 rounded-xl border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                >
                  Request Revision
                </Button>
              </div>

              {report.reviewedAt && (
                <div className="pt-3 border-t border-neutral-100 text-[11px] text-neutral-400">
                  Last reviewed{" "}
                  {new Date(report.reviewedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                  {report.reviewedByName ? ` by ${report.reviewedByName}` : ""}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
