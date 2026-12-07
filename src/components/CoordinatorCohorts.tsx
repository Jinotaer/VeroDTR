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
  Search,
  X,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  const [cohortSearch, setCohortSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const { showNotice: setNotice } = useToast();

  // Create Cohort Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [course, setCourse] = useState("BS Information Technology");
  const [academicTerm, setAcademicTerm] = useState("1st Sem 2026–2027");
  const [requiredHours, setRequiredHours] = useState("500");
  const [creating, setCreating] = useState(false);

  // Invite Modal
  const [inviteCohortId, setInviteCohortId] = useState<string | null>(null);
  const [studentQuery, setStudentQuery] = useState("");
  const [searchResults, setSearchResults] = useState<
    Array<{
      id: string;
      fullName: string;
      email: string;
      studentNumber: string;
      alreadyEnrolled: boolean;
      alreadyInvited: boolean;
    }>
  >([]);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [selectedRecipients, setSelectedRecipients] = useState<
    Array<{ email: string; fullName?: string }>
  >([]);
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

  useEffect(() => {
    if (!inviteCohortId) {
      setStudentQuery("");
      setSearchResults([]);
      setSelectedRecipients([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingStudents(true);
      try {
        const res = await fetch(
          `/api/cohorts/search-students?cohortId=${encodeURIComponent(
            inviteCohortId
          )}&q=${encodeURIComponent(studentQuery)}`
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.students || []);
        }
      } finally {
        setSearchingStudents(false);
      }
    }, 160);
    return () => clearTimeout(timer);
  }, [inviteCohortId, studentQuery]);

  function addRecipient(email: string, fullName?: string) {
    const normalized = email.trim().toLowerCase();
    if (!normalized) return;
    setSelectedRecipients((prev) =>
      prev.some((r) => r.email === normalized) ? prev : [...prev, { email: normalized, fullName }]
    );
    setStudentQuery("");
  }

  function removeRecipient(email: string) {
    setSelectedRecipients((prev) => prev.filter((r) => r.email !== email));
  }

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
    if (!inviteCohort) return;
    const allEmails = selectedRecipients.map((r) => r.email);
    const trimmedQuery = studentQuery.trim().toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedQuery) && !allEmails.includes(trimmedQuery)) {
      allEmails.push(trimmedQuery);
    }
    if (allEmails.length === 0) return;

    setSendingInvites(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/cohorts/${inviteCohort.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailsText: allEmails.join(", ") }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ type: "err", text: data.error || "Could not send invitations." });
      } else {
        const emailNote =
          typeof data.emailedCount === "number" && data.emailedCount > 0
            ? ` (${data.emailedCount} email${data.emailedCount === 1 ? "" : "s"} sent)`
            : "";
        setNotice({
          type: "ok",
          text: `Invited ${data.invitedCount} ${
            data.invitedCount === 1 ? "student" : "students"
          } to ${inviteCohort.name}${emailNote}.`,
        });
        setSelectedRecipients([]);
        setStudentQuery("");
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
      {/* Page Header */}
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

      {/* Toolbar: Search on Left + Create Button on Right */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
          />
          <input
            type="text"
            value={cohortSearch}
            onChange={(e) => setCohortSearch(e.target.value)}
            placeholder="Search cohorts, courses, terms, or codes..."
            className="w-full h-10 pl-9 pr-8 rounded-xl border border-neutral-200 bg-white shadow-sm text-[13px] text-neutral-900 placeholder:text-neutral-500 hover:border-blue-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition"
          />
          {cohortSearch && (
            <button
              type="button"
              onClick={() => setCohortSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-400 hover:text-neutral-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <Button onClick={() => setCreateOpen(true)} className="h-10 rounded-xl px-4 shrink-0">
          <Plus className="w-4 h-4" />
          Create OJT Cohort
        </Button>
      </div>

      {/* Cohort List (Table on Desktop, Cards on Mobile) */}
      {(() => {
        const q = cohortSearch.trim().toLowerCase();
        const filteredCohorts = q
          ? cohorts.filter(
              (c) =>
                c.name.toLowerCase().includes(q) ||
                c.course.toLowerCase().includes(q) ||
                c.academicTerm.toLowerCase().includes(q) ||
                c.inviteCode.toLowerCase().includes(q)
            )
          : cohorts;

        if (loading) {
          return (
            <div className="h-44 rounded-2xl border border-neutral-200/80 bg-white animate-pulse" />
          );
        }

        return (
          <>
          {/* Desktop & Tablet Table View (Header always stays visible) */}
          <Card className="hidden md:block overflow-hidden border-neutral-200/80">
            <Table>
              <TableHeader>
                <TableRow className="bg-neutral-50/80 hover:bg-neutral-50/80 border-b border-neutral-200/80">
                  <TableHead className="py-3 pl-5 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase">
                    Cohort
                  </TableHead>
                  <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                    Term &amp; Hours
                  </TableHead>
                  <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                    Join Code
                  </TableHead>
                  <TableHead className="py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                    Enrolled / Bins
                  </TableHead>
                  <TableHead className="py-3 pr-5 text-right text-[11px] font-semibold tracking-wider text-neutral-500 uppercase whitespace-nowrap">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-neutral-100">
                {filteredCohorts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="py-14 text-center text-sm text-neutral-500">
                      {cohortSearch.trim()
                        ? `No cohorts match "${cohortSearch.trim()}".`
                        : "No OJT cohorts created yet."}
                    </TableCell>
                  </TableRow>
                ) : (
                filteredCohorts.map((c) => {
                  const inviteUrl =
                    typeof window !== "undefined"
                      ? `${window.location.origin}/join/${c.inviteCode}`
                      : `/join/${c.inviteCode}`;
                  return (
                    <TableRow key={c.id} className="hover:bg-neutral-50/70 transition-colors">
                      <TableCell className="py-4 pl-5">
                        <div className="font-semibold text-sm text-slate-950">{c.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{c.course}</div>
                      </TableCell>
                      <TableCell className="py-4 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-800">{c.academicTerm}</div>
                        <div className="inline-flex items-center gap-1 text-[11px] text-blue-700 font-semibold mt-0.5">
                          <Clock className="w-3 h-3" />
                          {c.requiredHours} hrs
                        </div>
                      </TableCell>
                      <TableCell className="py-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <code className="px-2 py-0.5 rounded-md bg-slate-100 font-mono text-xs font-semibold text-slate-900 select-all">
                            {c.inviteCode}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyText(`tbl-link-${c.id}`, inviteUrl)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 transition"
                            title="Copy invite link"
                          >
                            {copiedKey === `tbl-link-${c.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Link2 className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedKey === `tbl-link-${c.id}` ? "Copied" : "Copy link"}</span>
                          </button>
                        </div>
                      </TableCell>
                      <TableCell className="py-4 whitespace-nowrap tabular-nums">
                        <div className="flex items-center gap-3 text-xs">
                          <span className="font-semibold text-slate-900">
                            {c.studentCount}{" "}
                            <span className="font-normal text-slate-400">enrolled</span>
                          </span>
                          {c.pendingInvitations.length > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 text-amber-700">
                              {c.pendingInvitations.length} invited
                            </span>
                          )}
                          <span className="text-slate-500">
                            {c.activityCount}{" "}
                            <span className="text-slate-400">
                              {c.activityCount === 1 ? "bin" : "bins"}
                            </span>
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="py-4 pr-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRosterCohortId(c.id)}
                            className="h-8 rounded-lg border-slate-200 text-slate-700 hover:bg-slate-50"
                          >
                            <Users className="w-3.5 h-3.5" />
                            Roster ({c.studentCount})
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setInviteCohortId(c.id)}
                            className="h-8 rounded-lg"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            Invite
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                }))}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile-Only Cards View */}
          <div className="grid grid-cols-1 gap-4 md:hidden">
            {filteredCohorts.length === 0 ? (
              <Card className="border-neutral-200/80">
                <CardContent className="py-12 text-center text-sm text-neutral-500">
                  {cohortSearch.trim()
                    ? `No cohorts match "${cohortSearch.trim()}".`
                    : "No OJT cohorts created yet."}
                </CardContent>
              </Card>
            ) : (
              filteredCohorts.map((c) => {
              const inviteUrl =
                typeof window !== "undefined"
                  ? `${window.location.origin}/join/${c.inviteCode}`
                  : `/join/${c.inviteCode}`;
              return (
                <Card
                  key={c.id}
                  className="border-neutral-200/80 hover:border-blue-300/80 transition flex flex-col justify-between overflow-hidden"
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
                        <p className="text-xs text-slate-500 truncate mt-0.5">{c.course}</p>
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
            }))}
          </div>
        </>
        );
      })()}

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

            <div className="grid grid-cols-2 gap-3">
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
            </div>

            <Button type="submit" disabled={creating} className="w-full h-10 rounded-xl">
              {creating ? "Creating Cohort..." : "Create Cohort & Get Invite Link"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* INVITE STUDENTS MODAL (Polished Search Picker + Shareable Link) */}
      <Dialog open={Boolean(inviteCohort)} onOpenChange={(o) => !o && setInviteCohortId(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden p-6 rounded-2xl">
          <DialogHeader className="pr-8 space-y-1">
            <DialogTitle className="text-lg font-bold tracking-tight text-slate-950">
              Invite students to {inviteCohort?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Share an invite link or search students by name, email, or student ID.
            </DialogDescription>
          </DialogHeader>

          {inviteCohort && (
            <div className="space-y-5 pt-1 min-w-0 w-full">
              {/* Section 1: Shareable Link & Join Code */}
              <div className="space-y-2.5 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-blue-600" />
                    Invite link
                  </span>
                  <button
                    type="button"
                    disabled={regeneratingId === inviteCohort.id}
                    onClick={() => handleRegenerateCode(inviteCohort.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-600 transition"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${
                        regeneratingId === inviteCohort.id ? "animate-spin" : ""
                      }`}
                    />
                    Reset link
                  </button>
                </div>

                <div className="flex items-center gap-2 min-w-0 w-full">
                  <div className="flex-1 min-w-0 h-10 rounded-xl bg-slate-50 border border-slate-200/90 px-3 flex items-center overflow-hidden">
                    <span className="block w-full text-xs font-mono text-slate-600 truncate select-all">
                      {typeof window !== "undefined"
                        ? `${window.location.origin}/join/${inviteCohort.inviteCode}`
                        : `/join/${inviteCohort.inviteCode}`}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      copyText(
                        "modal-link",
                        `${window.location.origin}/join/${inviteCohort.inviteCode}`
                      )
                    }
                    className="h-10 rounded-xl px-4 shrink-0"
                  >
                    {copiedKey === "modal-link" ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedKey === "modal-link" ? "Copied" : "Copy link"}
                  </Button>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Join code:{" "}
                    <code className="font-mono font-semibold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded">
                      {inviteCohort.inviteCode}
                    </code>
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("modal-code", inviteCohort.inviteCode)}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition"
                  >
                    {copiedKey === "modal-code" ? "Copied!" : "Copy code"}
                  </button>
                </div>
              </div>

              <div className="border-t border-slate-100" />

              {/* Section 2: Searchable Student Email Picker */}
              <form onSubmit={handleSendEmailInvites} className="space-y-3">
                <Label htmlFor="student-search-invite" className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-blue-600" />
                  Search &amp; invite students
                </Label>

                {/* Selected Recipient Chips */}
                {selectedRecipients.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRecipients.map((r) => (
                      <span
                        key={r.email}
                        className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-blue-50 border border-blue-200/80 text-xs font-medium text-blue-900"
                      >
                        <span className="max-w-[200px] truncate">{r.fullName || r.email}</span>
                        <button
                          type="button"
                          onClick={() => removeRecipient(r.email)}
                          aria-label={`Remove ${r.email}`}
                          className="p-0.5 rounded-full text-blue-500 hover:bg-blue-100 hover:text-blue-800 transition"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Search Input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <Input
                    id="student-search-invite"
                    type="text"
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentQuery.trim())) {
                        e.preventDefault();
                        addRecipient(studentQuery.trim());
                      }
                    }}
                    placeholder="Type a student name, ID, or email address..."
                    className="h-10 pl-9 rounded-xl border-slate-200 bg-white focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600 text-sm"
                  />
                </div>

                {/* Live Student Search Results List */}
                <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {searchingStudents ? (
                    <div className="px-3.5 py-3 text-xs text-slate-400">Searching students...</div>
                  ) : (
                    <>
                      {/* Quick-add custom email if typed */}
                      {/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentQuery.trim()) &&
                        !searchResults.some(
                          (s) => s.email.toLowerCase() === studentQuery.trim().toLowerCase()
                        ) &&
                        !selectedRecipients.some(
                          (r) => r.email === studentQuery.trim().toLowerCase()
                        ) && (
                          <button
                            type="button"
                            onClick={() => addRecipient(studentQuery.trim())}
                            className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-blue-50/70 transition"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                                <Mail className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  Invite {studentQuery.trim().toLowerCase()}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Auto-enrolls when they register with this email
                                </div>
                              </div>
                            </div>
                            <span className="text-[11px] font-semibold text-blue-600 shrink-0">
                              + Add
                            </span>
                          </button>
                        )}

                      {searchResults.length === 0 ? (
                        <div className="px-3.5 py-4 text-xs text-slate-400 text-center">
                          {studentQuery.trim()
                            ? "No matching registered students — type a full email address to invite directly."
                            : "No registered students yet. Type an email address or share the invite link above."}
                        </div>
                      ) : (
                        searchResults.map((stu) => {
                          const isSelected = selectedRecipients.some(
                            (r) => r.email === stu.email.toLowerCase()
                          );
                          const disabled = stu.alreadyEnrolled || stu.alreadyInvited || isSelected;
                          const initials = stu.fullName
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((p) => p[0])
                            .join("")
                            .toUpperCase();
                          return (
                            <button
                              key={stu.id}
                              type="button"
                              disabled={disabled}
                              onClick={() => addRecipient(stu.email, stu.fullName)}
                              className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 disabled:opacity-65 disabled:cursor-default transition"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                                  {initials || "S"}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 truncate">
                                    {stu.fullName}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {stu.email}
                                    {stu.studentNumber ? ` · ${stu.studentNumber}` : ""}
                                  </div>
                                </div>
                              </div>
                              {stu.alreadyEnrolled ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 shrink-0">
                                  Enrolled
                                </span>
                              ) : stu.alreadyInvited ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 shrink-0">
                                  Invited
                                </span>
                              ) : isSelected ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 shrink-0">
                                  Selected
                                </span>
                              ) : (
                                <span className="text-xs font-semibold text-blue-600 shrink-0">
                                  + Select
                                </span>
                              )}
                            </button>
                          );
                        })
                      )}
                    </>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={
                    sendingInvites ||
                    (selectedRecipients.length === 0 &&
                      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentQuery.trim()))
                  }
                  className="w-full h-10 rounded-full text-sm font-semibold shadow-xs"
                >
                  <Mail className="w-4 h-4" />
                  {sendingInvites
                    ? "Sending Invitations..."
                    : selectedRecipients.length > 0
                    ? `Send Invitation (${selectedRecipients.length})`
                    : "Send Invitation"}
                </Button>
              </form>

              {/* Pending Email Invitations List */}
              {inviteCohort.pendingInvitations.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-700">
                    Pending invitations ({inviteCohort.pendingInvitations.length})
                  </div>
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 overflow-hidden max-h-36 overflow-y-auto">
                    {inviteCohort.pendingInvitations.map((inv) => (
                      <div
                        key={inv.id}
                        className="px-3.5 py-2 bg-white flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-700 truncate">{inv.email}</span>
                        <button
                          type="button"
                          onClick={() => handleRevokeInvite(inviteCohort.id, inv.id)}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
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
