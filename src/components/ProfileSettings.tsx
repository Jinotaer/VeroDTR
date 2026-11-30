"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  User,
  Building2,
  KeyRound,
  Eye,
  EyeOff,
  Save,
  LogOut,
  Clock,
  GraduationCap,
  Users,
  FileText,
  Shield,
  CalendarCheck,
  ArrowRight,
  SlidersHorizontal,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import {
  SHIFT_PRESETS,
  formatScheduleSummary,
  validateShiftSchedule,
  type ShiftSchedule,
} from "@/lib/schedule";

interface ProfilePayload {
  id: string;
  fullName: string;
  email: string;
  role: "STUDENT" | "COORDINATOR";
  departmentName: string;
  createdAt: string;
  coordinatorStats: {
    cohortsCount: number;
    studentsCount: number;
    activitiesCount: number;
  } | null;
  student: {
    id: string;
    studentNumber: string;
    course: string;
    section: string;
    requiredHours: number;
    companyName: string;
    companyAddress: string;
    supervisorName: string;
    supervisorEmail: string;
    cohortName: string | null;
    academicTerm: string | null;
    coordinatorName: string | null;
    departmentName: string | null;
    scheduleAmIn: string;
    scheduleAmOut: string;
    schedulePmIn: string;
    schedulePmOut: string;
    scheduleConfigured: boolean;
  } | null;
}

export function ProfileSettings() {
  const router = useRouter();
  const toast = useToast();
  const [profile, setProfile] = useState<ProfilePayload | null>(null);
  const [loading, setLoading] = useState(true);

  // Personal & Account form
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [course, setCourse] = useState("");
  const [section, setSection] = useState("");
  const [savingAccount, setSavingAccount] = useState(false);

  // Student Host Company & Supervisor form
  const [companyName, setCompanyName] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [supervisorName, setSupervisorName] = useState("");
  const [supervisorEmail, setSupervisorEmail] = useState("");
  const [savingCompany, setSavingCompany] = useState(false);

  // Student Shift Schedule form
  const [schedAmIn, setSchedAmIn] = useState("08:00");
  const [schedAmOut, setSchedAmOut] = useState("12:00");
  const [schedPmIn, setSchedPmIn] = useState("13:00");
  const [schedPmOut, setSchedPmOut] = useState("17:00");
  const [savingSchedule, setSavingSchedule] = useState(false);

  // Password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      const res = await fetch("/api/profile", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const p: ProfilePayload = data.profile;
      setProfile(p);
      setFullName(p.fullName);
      setEmail(p.email);
      setDepartmentName(p.departmentName || "");
      if (p.student) {
        setStudentNumber(p.student.studentNumber);
        setCourse(p.student.course);
        setSection(p.student.section);
        setCompanyName(p.student.companyName);
        setCompanyAddress(p.student.companyAddress);
        setSupervisorName(p.student.supervisorName);
        setSupervisorEmail(p.student.supervisorEmail);
        setSchedAmIn(p.student.scheduleAmIn);
        setSchedAmOut(p.student.scheduleAmOut);
        setSchedPmIn(p.student.schedulePmIn);
        setSchedPmOut(p.student.schedulePmOut);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setSavingAccount(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          ...(profile?.role === "COORDINATOR"
            ? { departmentName }
            : { studentNumber, course, section }),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save profile changes.");
      } else {
        toast.success("Profile information updated.");
        await loadProfile();
        router.refresh();
      }
    } finally {
      setSavingAccount(false);
    }
  }

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault();
    setSavingCompany(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          companyName,
          companyAddress,
          supervisorName,
          supervisorEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save host company details.");
      } else {
        toast.success("Host company and supervisor details saved for DTR exports.");
        await loadProfile();
        router.refresh();
      }
    } finally {
      setSavingCompany(false);
    }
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
      toast.error(check.error);
      return;
    }
    setSavingSchedule(true);
    try {
      const res = await fetch("/api/student/schedule", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(candidate),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not save shift schedule.");
      } else {
        toast.success(`Shift schedule updated (${formatScheduleSummary(data.schedule)}).`);
        await loadProfile();
      }
    } finally {
      setSavingSchedule(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not update password.");
      } else {
        toast.success("Password updated successfully.");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (loading) {
    return <div className="py-16 text-center text-xs text-neutral-400">Loading profile...</div>;
  }

  if (!profile) {
    return (
      <div className="py-16 text-center text-sm text-neutral-500">
        Unable to load account profile.
      </div>
    );
  }

  const initials = profile.fullName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const joinedDate = new Date(profile.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
            Profile &amp; Settings
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Manage your account information, OJT details, and password security.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={handleLogout}
          className="h-9 rounded-lg px-4 border-neutral-200 text-neutral-700 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50/50 self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </Button>
      </div>

      {/* Top Identity Summary Banner */}
      <Card className="border-neutral-200/80">
        <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white text-lg font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-semibold text-neutral-950 truncate">
                  {profile.fullName}
                </h3>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700">
                  {profile.role === "COORDINATOR" ? "OJT Coordinator" : "OJT Student"}
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-0.5 truncate">
                {profile.email} &middot; Member since {joinedDate}
              </p>
              {profile.student && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600">
                  <span className="font-mono text-neutral-500">
                    ID: {profile.student.studentNumber}
                  </span>
                  {profile.student.cohortName && (
                    <span>
                      Cohort: <strong className="font-medium text-neutral-800">{profile.student.cohortName}</strong>
                    </span>
                  )}
                  {profile.student.coordinatorName && (
                    <span>
                      Coordinator:{" "}
                      <strong className="font-medium text-neutral-800">
                        {profile.student.coordinatorName}
                      </strong>
                    </span>
                  )}
                </div>
              )}
              {profile.role === "COORDINATOR" && (
                <div className="mt-1.5 text-xs text-neutral-600">
                  Department:{" "}
                  <strong className="font-medium text-neutral-800">
                    {profile.departmentName || "OJT Department"}
                  </strong>
                </div>
              )}
            </div>
          </div>

          {profile.role === "STUDENT" && profile.student && (
            <div className="flex items-center gap-3 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-neutral-100">
              <div className="px-3.5 py-2 rounded-xl bg-neutral-50 border border-neutral-200/70 text-center">
                <div className="text-[11px] text-neutral-500">Required OJT</div>
                <div className="text-sm font-semibold text-neutral-900 tabular-nums">
                  {profile.student.requiredHours > 0 ? `${profile.student.requiredHours} hrs` : "Not set"}
                </div>
              </div>
              <Button asChild size="sm" variant="outline" className="h-9 rounded-lg border-neutral-200">
                <Link href="/student/attendance">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  Attendance &amp; DTR
                </Link>
              </Button>
            </div>
          )}

          {profile.role === "COORDINATOR" && profile.coordinatorStats && (
            <div className="flex items-center gap-2.5 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-neutral-100">
              <div className="px-3 py-1.5 rounded-xl bg-neutral-50 border border-neutral-200/70 text-center">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">Cohorts</div>
                <div className="text-sm font-semibold text-neutral-900 tabular-nums">
                  {profile.coordinatorStats.cohortsCount}
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-neutral-50 border border-neutral-200/70 text-center">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">Students</div>
                <div className="text-sm font-semibold text-neutral-900 tabular-nums">
                  {profile.coordinatorStats.studentsCount}
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-neutral-50 border border-neutral-200/70 text-center">
                <div className="text-[10px] uppercase tracking-wider text-neutral-400">Bins</div>
                <div className="text-sm font-semibold text-neutral-900 tabular-nums">
                  {profile.coordinatorStats.activitiesCount}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main 2-Column Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Profile Details + Role-Specific Details */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card 1: Account & Personal Info */}
          <Card className="border-neutral-200/80">
            <CardHeader className="pb-4 border-b border-neutral-100">
              <CardTitle className="flex items-center gap-2 text-[15px] font-semibold text-neutral-900">
                <User className="w-4 h-4 text-blue-600" />
                Account Information
              </CardTitle>
              <CardDescription>
                Update your display name, login email, and academic details.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleSaveAccount} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-name" className="text-xs font-medium text-neutral-700">
                      Full Name
                    </Label>
                    <Input
                      id="prof-name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="h-10 rounded-xl border-neutral-200"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-email" className="text-xs font-medium text-neutral-700">
                      Email Address
                    </Label>
                    <Input
                      id="prof-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-10 rounded-xl border-neutral-200"
                    />
                  </div>
                </div>

                {profile.role === "COORDINATOR" ? (
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-dept" className="text-xs font-medium text-neutral-700">
                      College / OJT Department Name
                    </Label>
                    <Input
                      id="prof-dept"
                      value={departmentName}
                      onChange={(e) => setDepartmentName(e.target.value)}
                      placeholder="e.g., College of Computer Studies"
                      className="h-10 rounded-xl border-neutral-200"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-sid" className="text-xs font-medium text-neutral-700">
                        Student ID
                      </Label>
                      <Input
                        id="prof-sid"
                        required
                        value={studentNumber}
                        onChange={(e) => setStudentNumber(e.target.value)}
                        className="h-10 rounded-xl border-neutral-200 font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-course" className="text-xs font-medium text-neutral-700">
                        Course / Program
                      </Label>
                      <Input
                        id="prof-course"
                        required
                        value={course}
                        onChange={(e) => setCourse(e.target.value)}
                        className="h-10 rounded-xl border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-section" className="text-xs font-medium text-neutral-700">
                        Section
                      </Label>
                      <Input
                        id="prof-section"
                        value={section}
                        onChange={(e) => setSection(e.target.value)}
                        placeholder="e.g., BSIT 4-A"
                        className="h-10 rounded-xl border-neutral-200"
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <Button type="submit" disabled={savingAccount} className="h-9 rounded-lg px-4">
                    <Save className="w-3.5 h-3.5" />
                    {savingAccount ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Student-Only: Host Company & On-Site Supervisor */}
          {profile.role === "STUDENT" && (
            <Card className="border-neutral-200/80">
              <CardHeader className="pb-4 border-b border-neutral-100">
                <CardTitle className="flex items-center gap-2 text-[15px] font-semibold text-neutral-900">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Host Company &amp; On-Site Supervisor
                </CardTitle>
                <CardDescription>
                  Printed automatically on your exported CSC Form 48 &amp; School Summary DTR PDFs.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-5">
                <form onSubmit={handleSaveCompany} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-comp-name" className="text-xs font-medium text-neutral-700">
                        Host Company Name
                      </Label>
                      <Input
                        id="prof-comp-name"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="e.g., Acme Tech Solutions Inc."
                        className="h-10 rounded-xl border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-comp-addr" className="text-xs font-medium text-neutral-700">
                        Company Address
                      </Label>
                      <Input
                        id="prof-comp-addr"
                        value={companyAddress}
                        onChange={(e) => setCompanyAddress(e.target.value)}
                        placeholder="City / Street address"
                        className="h-10 rounded-xl border-neutral-200"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-sup-name" className="text-xs font-medium text-neutral-700">
                        On-Site Supervisor Name
                      </Label>
                      <Input
                        id="prof-sup-name"
                        value={supervisorName}
                        onChange={(e) => setSupervisorName(e.target.value)}
                        placeholder="e.g., Engr. Marco Villanueva"
                        className="h-10 rounded-xl border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prof-sup-email" className="text-xs font-medium text-neutral-700">
                        Supervisor Email <span className="text-neutral-400 font-normal">(optional)</span>
                      </Label>
                      <Input
                        id="prof-sup-email"
                        type="email"
                        value={supervisorEmail}
                        onChange={(e) => setSupervisorEmail(e.target.value)}
                        placeholder="supervisor@company.com"
                        className="h-10 rounded-xl border-neutral-200"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end pt-1">
                    <Button type="submit" disabled={savingCompany} className="h-9 rounded-lg px-4">
                      <Save className="w-3.5 h-3.5" />
                      {savingCompany ? "Saving..." : "Save Company Info"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Coordinator-Only: Quick Workspace Shortcuts */}
          {profile.role === "COORDINATOR" && (
            <Card className="border-neutral-200/80">
              <CardHeader className="pb-4 border-b border-neutral-100">
                <CardTitle className="flex items-center gap-2 text-[15px] font-semibold text-neutral-900">
                  <GraduationCap className="w-4 h-4 text-blue-600" />
                  Coordinator Workspace Shortcuts
                </CardTitle>
                <CardDescription>
                  Quick access to core OJT department management tools.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    href: "/coordinator/cohorts",
                    label: "Manage OJT Cohorts",
                    desc: "Create cohorts & invite students",
                    icon: Users,
                  },
                  {
                    href: "/coordinator/attendance",
                    label: "Attendance Monitor",
                    desc: "Inspect live logs & photo proofs",
                    icon: CalendarCheck,
                  },
                  {
                    href: "/coordinator/reports",
                    label: "Narrative Reports",
                    desc: "Post bins & grade submissions",
                    icon: FileText,
                  },
                  {
                    href: "/coordinator/audit",
                    label: "DTR QR Audit",
                    desc: "Verify exported CSC48 snapshots",
                    icon: Shield,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group flex items-center justify-between gap-3 p-3 rounded-xl border border-neutral-200/80 bg-neutral-50/50 hover:bg-blue-50/50 hover:border-blue-300 transition"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-white border border-neutral-200/80 text-blue-600 flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-neutral-900 group-hover:text-blue-700 truncate">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-neutral-500 truncate">{item.desc}</div>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-neutral-400 group-hover:text-blue-600 shrink-0" />
                    </Link>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column (5 cols): Security & Password + Student Shift Schedule */}
        <div className="lg:col-span-5 space-y-6">
          {/* Security & Change Password */}
          <Card className="border-neutral-200/80">
            <CardHeader className="pb-4 border-b border-neutral-100">
              <CardTitle className="flex items-center gap-2 text-[15px] font-semibold text-neutral-900">
                <KeyRound className="w-4 h-4 text-blue-600" />
                Change Password
              </CardTitle>
              <CardDescription>
                Update your password regularly to keep your VeroDTR account secure.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={handleChangePassword} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="pw-current" className="text-xs font-medium text-neutral-700">
                    Current Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="pw-current"
                      type={showCurrentPw ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      className="h-10 rounded-xl border-neutral-200 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={showCurrentPw ? "Hide current password" : "Show current password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                    >
                      {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pw-new" className="text-xs font-medium text-neutral-700">
                    New Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="pw-new"
                      type={showNewPw ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="h-10 rounded-xl border-neutral-200 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? "Hide new password" : "Show new password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                    >
                      {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="pw-confirm" className="text-xs font-medium text-neutral-700">
                    Confirm New Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="pw-confirm"
                      type={showConfirmPw ? "text" : "password"}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="h-10 rounded-xl border-neutral-200 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? "Hide confirm password" : "Show confirm password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                    >
                      {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button type="submit" disabled={savingPassword} className="w-full h-10 rounded-xl">
                  <KeyRound className="w-4 h-4" />
                  {savingPassword ? "Updating password..." : "Update Password"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Student-Only: OJT Shift Schedule Quick Editor */}
          {profile.role === "STUDENT" && (
            <Card className="border-neutral-200/80">
              <CardHeader className="pb-4 border-b border-neutral-100">
                <CardTitle className="flex items-center gap-2 text-[15px] font-semibold text-neutral-900">
                  <SlidersHorizontal className="w-4 h-4 text-blue-600" />
                  OJT Shift Schedule
                </CardTitle>
                <CardDescription>
                  Controls your allowed Live 1-Tap AM/PM punch windows.
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4">
                <form onSubmit={handleSaveSchedule} className="space-y-4">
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
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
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

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="prof-am-in" className="text-[11px] text-neutral-600">
                        AM Time In
                      </Label>
                      <Input
                        id="prof-am-in"
                        type="time"
                        required
                        value={schedAmIn}
                        onChange={(e) => setSchedAmIn(e.target.value)}
                        className="h-9 rounded-xl border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="prof-am-out" className="text-[11px] text-neutral-600">
                        AM Time Out
                      </Label>
                      <Input
                        id="prof-am-out"
                        type="time"
                        required
                        value={schedAmOut}
                        onChange={(e) => setSchedAmOut(e.target.value)}
                        className="h-9 rounded-xl border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="prof-pm-in" className="text-[11px] text-neutral-600">
                        PM Time In
                      </Label>
                      <Input
                        id="prof-pm-in"
                        type="time"
                        required
                        value={schedPmIn}
                        onChange={(e) => setSchedPmIn(e.target.value)}
                        className="h-9 rounded-xl border-neutral-200"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="prof-pm-out" className="text-[11px] text-neutral-600">
                        PM Time Out
                      </Label>
                      <Input
                        id="prof-pm-out"
                        type="time"
                        required
                        value={schedPmOut}
                        onChange={(e) => setSchedPmOut(e.target.value)}
                        className="h-9 rounded-xl border-neutral-200"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="outline"
                    disabled={savingSchedule}
                    className="w-full h-9 rounded-xl border-neutral-200 hover:border-blue-300 hover:text-blue-700"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingSchedule ? "Saving..." : "Save Shift Schedule"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
