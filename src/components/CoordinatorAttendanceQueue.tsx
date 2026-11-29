"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Check,
  X,
  CheckCircle2,
  AlertCircle,
  Camera,
  ShieldCheck,
  PenTool,
  Sparkles,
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
import { SignaturePad } from "@/components/SignaturePad";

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

export function CoordinatorAttendanceQueue() {
  const [logs, setLogs] = useState<AttendanceItem[]>([]);
  const [filterStatus, setFilterStatus] = useState<"PENDING" | "APPROVED" | "REJECTED" | "ALL">("PENDING");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [viewingProofLog, setViewingProofLog] = useState<AttendanceItem | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [showSigPad, setShowSigPad] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    const [attRes, sigRes] = await Promise.all([
      fetch("/api/attendance"),
      fetch("/api/coordinator/signature"),
    ]);
    if (attRes.ok) setLogs((await attRes.json()).logs || []);
    if (sigRes.ok) setSignature((await sigRes.json()).signatureDataUrl ?? null);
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
          supervisorRemarks:
            status === "APPROVED" ? "Verified by OJT Coordinator" : "Please clarify shift hours",
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setNotice({ type: "err", text: d.error || "Update failed." });
      } else {
        setNotice({ type: "ok", text: `Attendance log marked as ${status}.` });
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleBulkApproveLive() {
    const pendingLive = logs.filter((l) => l.status === "PENDING" && l.entryMode !== "MANUAL");
    if (pendingLive.length === 0) return;
    setBulkBusy(true);
    setNotice(null);
    try {
      await Promise.all(
        pendingLive.map((l) =>
          fetch(`/api/attendance/${l.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              status: "APPROVED",
              supervisorRemarks: "Bulk-verified LIVE PUNCH by OJT Coordinator",
            }),
          })
        )
      );
      setNotice({
        type: "ok",
        text: `Approved ${pendingLive.length} verified LIVE PUNCH ${
          pendingLive.length === 1 ? "log" : "logs"
        }.`,
      });
      await loadData();
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleSaveSignature(dataUrl: string) {
    setNotice(null);
    const res = await fetch("/api/coordinator/signature", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signatureDataUrl: dataUrl }),
    });
    if (res.ok) {
      setSignature(dataUrl);
      setNotice({ type: "ok", text: "Coordinator digital signature saved for exported DTR PDFs." });
      setShowSigPad(false);
    } else {
      setNotice({ type: "err", text: "Could not save signature." });
    }
  }

  const pendingLogs = logs.filter((l) => l.status === "PENDING");
  const pendingLiveCount = pendingLogs.filter((l) => l.entryMode !== "MANUAL").length;
  const filteredLogs =
    filterStatus === "ALL" ? logs : logs.filter((l) => l.status === filterStatus);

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
          {notice.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
              Attendance Approvals
            </h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200/80">
              {pendingLogs.length} pending
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            Inspect watermarked live photo proofs and approve your department&apos;s intern attendance logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingLiveCount > 0 && (
            <Button
              size="sm"
              disabled={bulkBusy}
              onClick={handleBulkApproveLive}
              className="h-9 rounded-lg px-3.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {bulkBusy ? "Approving..." : `Approve All Live (${pendingLiveCount})`}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowSigPad((v) => !v)}
            className="h-9 rounded-lg px-3.5 border-slate-200 bg-white text-slate-700"
          >
            <PenTool className="w-3.5 h-3.5 text-blue-600" />
            {signature ? "Update DTR Signature" : "Set DTR Signature"}
          </Button>
        </div>
      </div>

      {showSigPad && (
        <Card className="border-blue-200/80 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Coordinator Digital Signature</CardTitle>
            <CardDescription className="text-xs">
              Optional — embedded automatically on exported CSC Form 48 &amp; School Summary DTR PDFs for your department.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SignaturePad existingSignature={signature} onSave={handleSaveSignature} />
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden border-neutral-200/80 shadow-none">
        <CardHeader className="border-b flex-col sm:flex-row sm:items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">Department Attendance Queue</CardTitle>
            <CardDescription className="text-xs">
              Green LIVE PUNCH logs were captured with locked server time; amber MANUAL ENTRY logs require closer review.
            </CardDescription>
          </div>
          <div className="flex items-center gap-1.5">
            {(["PENDING", "APPROVED", "REJECTED", "ALL"] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={filterStatus === st ? "default" : "secondary"}
                onClick={() => setFilterStatus(st)}
              >
                {st}
              </Button>
            ))}
          </div>
        </CardHeader>

        <div className="divide-y">
          {filteredLogs.length === 0 ? (
            <p className="p-10 text-sm text-muted-foreground text-center">
              No attendance logs matching &ldquo;{filterStatus}&rdquo;.
            </p>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-muted/30"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-foreground">
                      {log.student.user.fullName}
                    </span>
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
                    {log.entryMode === "MANUAL" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/90">
                        <AlertCircle className="w-3 h-3 text-amber-600" />
                        MANUAL ENTRY
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        LIVE PUNCH
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    AM: {fmtTime(log.amIn)} – {fmtTime(log.amOut)} &nbsp;|&nbsp; PM:{" "}
                    {fmtTime(log.pmIn)} – {fmtTime(log.pmOut)} &nbsp;|&nbsp;{" "}
                    <strong className="text-foreground">{fmtHours(log.renderedMinutes)}</strong>
                  </div>
                  {log.entryMode === "MANUAL" && log.manualReason && (
                    <div className="mt-1.5 inline-flex items-start gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/80 text-xs text-amber-900">
                      <span className="font-semibold shrink-0">Manual reason:</span>
                      <span>{log.manualReason}</span>
                    </div>
                  )}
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
            ))
          )}
        </div>
      </Card>

      {/* Watermarked Photo Proof Lightbox */}
      <Dialog open={Boolean(viewingProofLog)} onOpenChange={(o) => !o && setViewingProofLog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader className="pr-8">
            <DialogTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Watermarked Attendance Proof
            </DialogTitle>
            <DialogDescription className="text-xs">
              {viewingProofLog?.student.user.fullName} &middot; {viewingProofLog?.date} &middot;{" "}
              {viewingProofLog?.evidenceType === "CAMERA"
                ? "Verified Live Camera Capture"
                : "Uploaded Image File"}
            </DialogDescription>
          </DialogHeader>
          {viewingProofLog && (
            <div className="space-y-3">
              <div className="rounded-xl overflow-hidden border border-neutral-200 bg-neutral-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/attendance/${viewingProofLog.id}/evidence`}
                  alt="Watermarked attendance proof"
                  className="w-full max-h-[60vh] object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500">
                <span className="inline-flex items-center gap-1.5 font-medium text-neutral-700">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      viewingProofLog.evidenceType === "CAMERA" ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {viewingProofLog.evidenceType === "CAMERA" ? "LIVE CAMERA" : "UPLOADED FILE"}
                </span>
                {viewingProofLog.latitude && viewingProofLog.longitude && (
                  <span className="font-mono">
                    GPS: {viewingProofLog.latitude.toFixed(4)}, {viewingProofLog.longitude.toFixed(4)}
                  </span>
                )}
              </div>
              {viewingProofLog.evidenceHash && (
                <div className="text-[10px] font-mono text-neutral-400 bg-neutral-50 border border-neutral-200/80 rounded-lg px-2.5 py-1.5 break-all">
                  SHA-256: {viewingProofLog.evidenceHash}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
