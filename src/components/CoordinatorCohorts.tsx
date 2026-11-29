"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  Users,
  Mail,
  Link2,
  Copy,
  Check,
  RefreshCw,
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertCircle,
  Trash2,
  UserPlus,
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

interface PendingInvite {
  id: string;
  email: string;
  createdAt: string;
}

interface CohortStudent {
  id: string;
  studentNumber: string;
  fullName: string;
  email: string;
  companyName: string;
  requiredHours: number;
}

interface CohortItem {
  id: string;
  name: string;
  course: string;
  section: string;
  academicTerm: string;
  requiredHours: number;
  inviteCode: string;
  status: string;
  studentCount: number;
  activityCount: number;
  pendingInvitations: PendingInvite[];
  students: CohortStudent[];
}

export function CoordinatorCohorts() {
  const [cohorts, setCohorts] = useState<CohortItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Create Cohort Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [course, setCourse] = useState("BS Information Technology");
  const [section, setSection] = useState("");
  const [academicTerm, setAcademicTerm] = useState("1st Sem 2026–2027");
  const [requiredHours, setRequiredHours] = useState("500");
  const [creating, setCreating] = useState(false);

  // Invite Modal
  const [inviteCohortId, setInviteCohortId] = useState<string | null>(null);
  const [emailsText, setEmailsText] = useState("");
  const [sendingInvites, setSendingInvites] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);

  // Roster Modal
  const [rosterCohortId, setRosterCohortId] = useState<string | null>(null);

  const loadCohorts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cohorts");
      if (res.ok) {
        const data = await res.json();
        setCohorts(data.cohorts || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCohorts();
  }, [loadCohorts]);

  const inviteCohort = cohorts.find((c) => c.id === inviteCohortId) ?? null;
  const rosterCohort = cohorts.find((c) => c.id === rosterCohortId) ?? null;

  async function handleCreateCohort(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setNotice(null);
    try {
      const res = await fetch("/api/cohorts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          course,
          section,
          academicTerm,
          requiredHours: Number(requiredHours) || 500,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not create OJT Cohort." });
      } else {
        setNotice({
          type: "ok",
          text: `Created OJT Cohort "${data.cohort.name}" (Invite Code: ${data.cohort.inviteCode}).`,
        });
        setName("");
        setSection("");
        setCreateOpen(false);
        await loadCohorts();
        setInviteCohortId(data.cohort.id);
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleSendEmailInvites(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteCohort || !emailsText.trim()) return;
    setSendingInvites(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/cohorts/${inviteCohort.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailsText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not send invitations." });
      } else {
        const extra =
          data.invalidEmails?.length > 0
            ? ` (Skipped invalid: ${data.invalidEmails.join(", ")})`
            : "";
        setNotice({
          type: "ok",
          text: `Invited ${data.invitedCount} ${
            data.invitedCount === 1 ? "student" : "students"
          } to ${inviteCohort.name}.${extra}`,
        });
        setEmailsText("");
        await loadCohorts();
      }
    } finally {
      setSendingInvites(false);
    }
  }

  async function handleRevokeInvite(cohortId: string, invitationId: string) {
    const res = await fetch(`/api/cohorts/${cohortId}/invite`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invitationId }),
    });
    if (res.ok) {
      await loadCohorts();
    }
  }

  async function handleRegenerateCode(cohortId: string) {
    setRegeneratingId(cohortId);
    try {
      const res = await fetch(`/api/cohorts/${cohortId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerateCode: true }),
      });
      if (res.ok) {
        await loadCohorts();
      }
    } finally {
      setRegeneratingId(null);
    }
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Clipboard blocked
    }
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
          {notice.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-semibold tracking-tight text-neutral-950">OJT Cohorts</h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200/80">
              {cohorts.length} {cohorts.length === 1 ? "cohort" : "cohorts"}
            </span>
          </div>
          <p className="text-xs text-neutral-500 mt-1">
            Create OJT batches for your college department, invite students via email or shareable link, and target submission bins per cohort.
          </p>
        </div>

        <Button onClick={() => setCreateOpen(true)} className="h-9 rounded-lg px-4">
          <Plus className="w-4 h-4" />
          Create OJT Cohort
        </Button>
      </div>

      {/* Cohort Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-52 rounded-2xl border border-neutral-200/80 bg-white animate-pulse" />
          ))}
        </div>
      ) : cohorts.length === 0 ? (
        <Card className="border-dashed border-neutral-300 shadow-none">
          <CardContent className="py-14 text-center space-y-3">
            <Users className="w-9 h-9 text-neutral-300 mx-auto" />
            <div className="text-sm font-semibold text-neutral-900">No OJT Cohorts yet</div>
            <p className="text-xs text-neutral-500 max-w-sm mx-auto">
              Create your first OJT Cohort (e.g., BSIT 4-1 OJT Batch) to start inviting students by email or shareable join link.
            </p>
            <Button onClick={() => setCreateOpen(true)} className="h-9 rounded-lg px-4">
              <Plus className="w-4 h-4" />
              Create First Cohort
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {cohorts.map((c) => {
            const inviteUrl =
              typeof window !== "undefined"
                ? `${window.location.origin}/join/${c.inviteCode}`
                : `/join/${c.inviteCode}`;
            return (
              <Card
                key={c.id}
                className="border-neutral-200/80 shadow-none hover:border-blue-300/80 transition flex flex-col justify-between overflow-hidden"
              >
                {/* Clean Royal-Blue Accent Header */}
                <div className="px-5 pt-5 pb-4 bg-gradient-to-br from-[#EFF6FF] via-[#F8FAFF] to-white border-b border-neutral-100">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-blue-200/80 text-blue-700">
                        {c.academicTerm}
                      </span>
                      <h3 className="mt-2 text-base font-bold text-slate-950 truncate">
                        {c.name}
                      </h3>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {c.course} &middot; {c.section}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 shrink-0">
                      <Clock className="w-3 h-3 text-blue-600" />
                      {c.requiredHours}h
                    </span>
                  </div>
                </div>

                <CardContent className="p-5 space-y-4">
                  {/* Stats Row */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-neutral-50 border border-neutral-100 py-2 px-1">
                      <div className="text-base font-bold text-slate-950 tabular-nums">
                        {c.studentCount}
                      </div>
                      <div className="text-[10px] text-slate-500">Enrolled</div>
                    </div>
                    <div className="rounded-xl bg-neutral-50 border border-neutral-100 py-2 px-1">
                      <div className="text-base font-bold text-amber-700 tabular-nums">
                        {c.pendingInvitations.length}
                      </div>
                      <div className="text-[10px] text-slate-500">Invited</div>
                    </div>
                    <div className="rounded-xl bg-neutral-50 border border-neutral-100 py-2 px-1">
                      <div className="text-base font-bold text-blue-700 tabular-nums">
                        {c.activityCount}
                      </div>
                      <div className="text-[10px] text-slate-500">Report Bins</div>
                    </div>
                  </div>

                  {/* Quick Copy Invite Link Bar */}
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
                    <div className="min-w-0">
                      <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                        Join Code
                      </div>
                      <code className="text-xs font-mono font-bold text-slate-900 select-all">
                        {c.inviteCode}
                      </code>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyText(`link-${c.id}`, inviteUrl)}
                      className="h-8 rounded-lg bg-white border-slate-200 text-xs text-slate-700 hover:bg-slate-50 shrink-0"
                    >
                      {copiedKey === `link-${c.id}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Link2 className="w-3.5 h-3.5 text-blue-600" />
                      )}
                      {copiedKey === `link-${c.id}` ? "Copied" : "Copy Link"}
                    </Button>
                  </div>

                  {/* Card Actions */}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Button
                      size="sm"
                      onClick={() => setInviteCohortId(c.id)}
                      className="h-9 rounded-lg"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Invite Students
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setRosterCohortId(c.id)}
                      className="h-9 rounded-lg border-slate-200 text-slate-700"
                    >
                      <Users className="w-3.5 h-3.5" />
                      Roster ({c.studentCount})
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* CREATE OJT COHORT MODAL */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-base font-semibold">Create OJT Cohort</DialogTitle>
            <DialogDescription className="text-xs">
              Set up a new OJT batch/section for your college department. A unique join link &amp; code will be generated automatically.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateCohort} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cohort-name" className="text-xs font-medium">
                Cohort Name
              </Label>
              <Input
                id="cohort-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., BSIT 4-2 OJT Batch"
                className="h-10 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cohort-section" className="text-xs font-medium">
                  Section / Group
                </Label>
                <Input
                  id="cohort-section"
                  required
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="e.g., BSIT 4-2"
                  className="h-10 rounded-xl"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cohort-hours" className="text-xs font-medium">
                  Required Hours
                </Label>
                <Input
                  id="cohort-hours"
                  type="number"
                  min={40}
                  max={2000}
                  required
                  value={requiredHours}
                  onChange={(e) => setRequiredHours(e.target.value)}
                  className="h-10 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cohort-course" className="text-xs font-medium">
                Degree Program / Course
              </Label>
              <Input
                id="cohort-course"
                required
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="BS Information Technology"
                className="h-10 rounded-xl"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cohort-term" className="text-xs font-medium">
                Academic Term / Semester
              </Label>
              <Input
                id="cohort-term"
                required
                value={academicTerm}
                onChange={(e) => setAcademicTerm(e.target.value)}
                placeholder="1st Sem 2026–2027"
                className="h-10 rounded-xl"
              />
            </div>

            <Button type="submit" disabled={creating} className="w-full h-10 rounded-xl">
              {creating ? "Creating Cohort..." : "Create Cohort & Get Invite Link"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* INVITE STUDENTS MODAL (Email + Shareable Link) */}
      <Dialog open={Boolean(inviteCohort)} onOpenChange={(o) => !o && setInviteCohortId(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader className="pr-8">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <UserPlus className="w-4 h-4 text-blue-600" />
              Invite Students to {inviteCohort?.name}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Forward the shareable invite link directly or invite students by email.
            </DialogDescription>
          </DialogHeader>

          {inviteCohort && (
            <div className="space-y-5">
              {/* Section 1: Copy Shareable Link & Join Code */}
              <div className="rounded-xl bg-[#F4F7FC] border border-blue-200/80 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-blue-600" />
                    Shareable Invite Link
                  </span>
                  <button
                    type="button"
                    disabled={regeneratingId === inviteCohort.id}
                    onClick={() => handleRegenerateCode(inviteCohort.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-700"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${
                        regeneratingId === inviteCohort.id ? "animate-spin" : ""
                      }`}
                    />
                    Reset Link
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Input
                    readOnly
                    value={
                      typeof window !== "undefined"
                        ? `${window.location.origin}/join/${inviteCohort.inviteCode}`
                        : `/join/${inviteCohort.inviteCode}`
                    }
                    className="h-9 bg-white text-xs font-mono text-slate-700"
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      copyText(
                        "modal-link",
                        `${window.location.origin}/join/${inviteCohort.inviteCode}`
                      )
                    }
                    className="h-9 rounded-lg px-3.5 shrink-0"
                  >
                    {copiedKey === "modal-link" ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedKey === "modal-link" ? "Copied" : "Copy Link"}
                  </Button>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    Join Code:{" "}
                    <code className="font-mono font-bold text-slate-900">
                      {inviteCohort.inviteCode}
                    </code>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("modal-code", inviteCohort.inviteCode)}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    {copiedKey === "modal-code" ? "Code copied!" : "Copy code only"}
                  </button>
                </div>
              </div>

              {/* Section 2: Invite by Email */}
              <form onSubmit={handleSendEmailInvites} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="invite-emails" className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-blue-600" />
                    Invite by Student Email
                  </Label>
                  <Textarea
                    id="invite-emails"
                    rows={3}
                    value={emailsText}
                    onChange={(e) => setEmailsText(e.target.value)}
                    placeholder="student1@school.edu, student2@school.edu&#10;(Separate multiple emails with commas or new lines)"
                    className="resize-none rounded-xl text-xs"
                  />
                  <p className="text-[11px] text-slate-500">
                    Registered students receive an instant in-app invitation banner &amp; bell alert. New students are auto-enrolled when they sign up with that email.
                  </p>
                </div>
                <Button
                  type="submit"
                  disabled={sendingInvites || !emailsText.trim()}
                  className="w-full h-9 rounded-xl"
                >
                  <Mail className="w-3.5 h-3.5" />
                  {sendingInvites ? "Sending Invitations..." : "Send Email Invitations"}
                </Button>
              </form>

              {/* Pending Email Invitations List */}
              {inviteCohort.pendingInvitations.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-700">
                    Pending Email Invitations ({inviteCohort.pendingInvitations.length})
                  </div>
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 overflow-hidden max-h-40 overflow-y-auto">
                    {inviteCohort.pendingInvitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="px-3 py-2 bg-white flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-700 truncate">{inv.email}</span>
                        <button
                          type="button"
                          onClick={() => handleRevokeInvite(inviteCohort.id, inv.id)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          title="Revoke invitation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* COHORT ROSTER MODAL */}
      <Dialog open={Boolean(rosterCohort)} onOpenChange={(o) => !o && setRosterCohortId(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader className="pr-8">
            <DialogTitle className="text-base font-semibold">
              {rosterCohort?.name} — Enrolled Students
            </DialogTitle>
            <DialogDescription className="text-xs">
              {rosterCohort?.course} &middot; {rosterCohort?.academicTerm} &middot;{" "}
              {rosterCohort?.requiredHours} required hours
            </DialogDescription>
          </DialogHeader>

          {rosterCohort && (
            <div className="space-y-4">
              {rosterCohort.students.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <p className="text-sm text-slate-500">No students enrolled in this cohort yet.</p>
                  <Button
                    size="sm"
                    onClick={() => {
                      const id = rosterCohort.id;
                      setRosterCohortId(null);
                      setInviteCohortId(id);
                    }}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Invite Students Now
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 overflow-hidden">
                  {rosterCohort.students.map((stu) => (
                    <div
                      key={stu.id}
                      className="px-3.5 py-2.5 bg-white flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {stu.fullName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {stu.studentNumber} &middot; {stu.email}
                        </div>
                      </div>
                      <span className="text-xs text-slate-500 shrink-0">{stu.companyName}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <Button size="sm" variant="outline" asChild className="rounded-lg">
                  <Link href="/coordinator/reports">
                    <ClipboardList className="w-3.5 h-3.5 text-blue-600" />
                    Manage Submission Bins
                  </Link>
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    const id = rosterCohort.id;
                    setRosterCohortId(null);
                    setInviteCohortId(id);
                  }}
                  className="rounded-lg"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Invite More
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
