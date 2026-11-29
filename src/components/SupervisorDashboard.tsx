"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { SignaturePad } from "./SignaturePad";
import { Check, X, Users, Clock, PenTool, CheckCircle2, AlertCircle, Download, Camera, MapPin } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type SupervisorSection = "overview" | "approvals" | "interns" | "signature";

interface SupervisorLog {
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
  status: string;
  student: {
    id: string;
    studentNumber: string;
    course: string;
    user: { fullName: string; email: string };
  };
}

interface SupervisedStudent {
  id: string;
  studentNumber: string;
  fullName: string;
  course: string;
  section: string;
  requiredHours: number;
  pendingAttendanceCount: number;
  progress: {
    renderedMinutes: number;
    completionPercent: number;
    projectedFinishDate: string | null;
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

export function SupervisorDashboard({
  section = "overview",
  existingSignature,
}: {
  section?: SupervisorSection;
  existingSignature: string | null;
}) {
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const [logs, setLogs] = useState<SupervisorLog[]>([]);
  const [students, setStudents] = useState<SupervisedStudent[]>([]);
  const [signature, setSignature] = useState<string | null>(existingSignature);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "PENDING" | "APPROVED">("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewingProofLog, setViewingProofLog] = useState<SupervisorLog | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    const [logsRes, stuRes] = await Promise.all([
      fetch("/api/attendance"),
      fetch("/api/coordinator/students"),
    ]);
    if (logsRes.ok) setLogs((await logsRes.json()).logs || []);
    if (stuRes.ok) setStudents((await stuRes.json()).students || []);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function updateLogStatus(id: string, status: "APPROVED" | "REJECTED") {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/attendance/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          supervisorRemarks: status === "APPROVED" ? "Verified by supervisor" : "Please clarify shift hours",
        }),
      });
      if (!res.ok) {
        setNotice({ type: "err", text: "Failed to update attendance status." });
      } else {
        setNotice({ type: "ok", text: `Attendance marked as ${status}.` });
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveSignature(dataUrl: string) {
    const res = await fetch("/api/supervisor/signature", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signatureDataUrl: dataUrl }),
    });
    if (res.ok) {
      setSignature(dataUrl);
      setNotice({
        type: "ok",
        text: "Digital signature saved! It will automatically appear on your interns' exported DTRs.",
      });
    }
  }

  const pendingLogs = logs.filter((l) => l.status === "PENDING");
  const filteredLogs =
    filterStatus === "ALL" ? logs : logs.filter((l) => l.status === filterStatus);

  function renderLogRow(log: SupervisorLog) {
    return (
      <div
        key={log.id}
        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/30"
      >
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-foreground">{log.student.user.fullName}</span>
            <span className="text-xs font-mono text-muted-foreground">{log.date}</span>
            <Badge
              variant={
                log.status === "APPROVED"
                  ? "success"
                  : log.status === "REJECTED"
                  ? "destructive"
                  : "warning"
              }
            >
              {log.status}
            </Badge>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            AM: {fmtTime(log.amIn)} – {fmtTime(log.amOut)} &nbsp;|&nbsp; PM: {fmtTime(log.pmIn)} –{" "}
            {fmtTime(log.pmOut)} &nbsp;|&nbsp;{" "}
            <strong className="text-foreground">{fmtHours(log.renderedMinutes)}</strong>
          </div>
          {log.taskNote && (
            <p className="text-xs text-muted-foreground mt-1">&ldquo;{log.taskNote}&rdquo;</p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {log.evidencePath && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setViewingProofLog(log)}
              className="border-neutral-200 text-neutral-700 hover:bg-neutral-50"
            >
              <Camera className="w-3.5 h-3.5 text-emerald-600" />
              Proof
            </Button>
          )}
          {log.status === "PENDING" && (
            <>
              <Button
                size="sm"
                variant="success"
                disabled={busyId === log.id}
                onClick={() => updateLogStatus(log.id, "APPROVED")}
              >
                <Check className="w-3.5 h-3.5" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-rose-700 border-rose-200 hover:bg-rose-50 hover:text-rose-800"
                disabled={busyId === log.id}
                onClick={() => updateLogStatus(log.id, "REJECTED")}
              >
                <X className="w-3.5 h-3.5" />
                Reject
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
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

      {section === "overview" && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-indigo-600" />
                  Assigned Interns
                </div>
                <div className="mt-1.5 text-2xl font-bold">{students.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-600" />
                  Pending Attendance Approvals
                </div>
                <div className="mt-1.5 text-2xl font-bold text-amber-700">{pendingLogs.length}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5">
                <div className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                  <PenTool className="w-4 h-4 text-emerald-600" />
                  DTR Digital Signature
                </div>
                <div className="mt-1.5 text-base font-bold">
                  {signature ? "Configured & Active" : "Not Set Yet"}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 overflow-hidden">
              <CardHeader className="border-b flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Pending Approvals</CardTitle>
                  <CardDescription>Logs waiting for your verification</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/supervisor/approvals">View all &rarr;</Link>
                </Button>
              </CardHeader>
              <div className="divide-y">
                {pendingLogs.length === 0 ? (
                  <p className="p-6 text-sm text-muted-foreground text-center">
                    All caught up! No pending attendance logs.
                  </p>
                ) : (
                  pendingLogs.slice(0, 5).map(renderLogRow)
                )}
              </div>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle>Intern Progress</CardTitle>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/supervisor/interns">Details &rarr;</Link>
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {students.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl bg-muted/40 border">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{s.fullName}</span>
                      <span className="text-xs font-bold text-indigo-700">
                        {s.progress.completionPercent}%
                      </span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {(s.progress.renderedMinutes / 60).toFixed(1)} / {s.requiredHours} hrs
                    </div>
                    <Progress value={s.progress.completionPercent} className="mt-2 h-1.5" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {section === "approvals" && (
        <Card className="overflow-hidden">
          <CardHeader className="border-b flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle>Attendance Approval Queue</CardTitle>
              <CardDescription>
                Approve or reject daily time records submitted by your assigned interns.
              </CardDescription>
            </div>
            <div className="flex gap-1.5">
              {(["ALL", "PENDING", "APPROVED"] as const).map((st) => (
                <Button
                  key={st}
                  size="sm"
                  variant={filterStatus === st ? "default" : "outline"}
                  onClick={() => setFilterStatus(st)}
                >
                  {st}
                </Button>
              ))}
            </div>
          </CardHeader>
          <div className="divide-y">
            {filteredLogs.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground text-center">No matching logs.</p>
            ) : (
              filteredLogs.map(renderLogRow)
            )}
          </div>
        </Card>
      )}

      {section === "interns" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {students.map((s) => (
            <Card key={s.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-foreground">{s.fullName}</h3>
                    <p className="text-xs text-muted-foreground">
                      {s.studentNumber} • {s.course} ({s.section})
                    </p>
                  </div>
                  <Badge variant="info">{s.progress.completionPercent}%</Badge>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium mb-1.5">
                    <span>{(s.progress.renderedMinutes / 60).toFixed(1)} hrs rendered</span>
                    <span>Goal: {s.requiredHours} hrs</span>
                  </div>
                  <Progress value={s.progress.completionPercent} />
                </div>

                <div className="flex items-center justify-between pt-2 border-t text-xs text-muted-foreground">
                  <span>Projected finish: {s.progress.projectedFinishDate || "—"}</span>
                  <Button variant="outline" size="sm" asChild>
                    <a
                      href={`/api/dtr/export?month=${currentMonth}&format=pdf&template=CSC48&studentId=${s.id}`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export DTR
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {section === "signature" && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Supervisor Digital Signature</CardTitle>
            <CardDescription>
              Draw your signature below. It will automatically embed on your interns&apos; official CSC Form 48 and School Summary PDF exports.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SignaturePad existingSignature={signature} onSave={handleSaveSignature} />
          </CardContent>
        </Card>
      )}

      {/* Supervisor Attendance Proof Lightbox */}
      <Dialog
        open={Boolean(viewingProofLog)}
        onOpenChange={(open) => !open && setViewingProofLog(null)}
      >
        <DialogContent className="sm:max-w-lg">
          {viewingProofLog && (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="text-base font-semibold text-neutral-950">
                  {viewingProofLog.student.user.fullName} &middot; {viewingProofLog.date}
                </DialogTitle>
                <DialogDescription className="text-xs text-neutral-500">
                  Auto-watermarked attendance proof submitted by the intern.
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-xl overflow-hidden border border-neutral-200 bg-neutral-950">
                <img
                  src={`/api/attendance/${viewingProofLog.id}/evidence`}
                  alt={`Attendance proof for ${viewingProofLog.student.user.fullName}`}
                  className="w-full max-h-[360px] object-contain block"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${
                    viewingProofLog.evidenceType === "CAMERA"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-700"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      viewingProofLog.evidenceType === "CAMERA"
                        ? "bg-emerald-500"
                        : "bg-amber-500"
                    }`}
                  />
                  {viewingProofLog.evidenceType === "CAMERA"
                    ? "Live Camera Capture (High Trust)"
                    : "Uploaded File (Gallery)"}
                </span>
                {viewingProofLog.latitude && viewingProofLog.longitude && (
                  <a
                    href={`https://maps.google.com/?q=${viewingProofLog.latitude},${viewingProofLog.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    Open GPS Location
                  </a>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
