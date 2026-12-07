"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { AuthSplitShell } from "@/components/AuthSplitShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

const ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google Sign-In needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your .env file (redirect URI: /api/auth/google/callback).",
  google_auth_cancelled: "Google Sign-In was cancelled. Please try again.",
  google_email_unverified: "Your Google account email must be verified to sign up.",
  google_auth_failed: "Could not complete Google Sign-Up. Please try again or register with email.",
};

export default function RegisterPage() {
  const router = useRouter();
  const toast = useToast();
  const [role, setRole] = useState<"STUDENT" | "COORDINATOR">("STUDENT");
  const [inviteCode, setInviteCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    idNumber: "",
    fullName: "",
    email: "",
    password: "",
    confirmPassword: "",
    coordinatorAccessCode: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const errCode = params.get("error");
    if (code) {
      setRole("STUDENT");
      setInviteCode(code.toUpperCase());
    }
    if (errCode && ERROR_MESSAGES[errCode]) {
      toast.error(ERROR_MESSAGES[errCode]);
    }
  }, [toast]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          studentNumber: role === "STUDENT" ? form.idNumber : undefined,
          inviteCode: role === "STUDENT" && inviteCode ? inviteCode : undefined,
          coordinatorAccessCode:
            role === "COORDINATOR" && form.coordinatorAccessCode.trim()
              ? form.coordinatorAccessCode.trim()
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Registration failed.");
        return;
      }
      toast.success("Account created! Welcome to VeroDTR.");
      router.push(data.redirectTo || "/student");
      router.refresh();
    } catch {
      toast.error("Network error while creating account.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthSplitShell>
      <div className="space-y-5">
        {/* Heading */}
        <div className="space-y-1">
          <h2 className="text-[26px] font-bold tracking-[-0.02em] text-slate-950">
            Create Account
          </h2>
          <p className="text-sm text-slate-500">
            Get started with your VeroDTR account.
          </p>
        </div>

        {inviteCode && (
          <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200/80 text-xs text-blue-800">
            Joining OJT Cohort with invite code{" "}
            <code className="font-mono font-bold text-blue-900">{inviteCode}</code>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Compact Role Dropdown (hidden when joining via cohort invite link) */}
          {!inviteCode && (
            <div className="space-y-1.5">
              <Label htmlFor="reg-role" className="text-xs font-semibold text-slate-800">
                Account Role
              </Label>
              <select
                id="reg-role"
                value={role}
                onChange={(e) => setRole(e.target.value as "STUDENT" | "COORDINATOR")}
                className="flex h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="STUDENT">Student</option>
                <option value="COORDINATOR">Coordinator</option>
              </select>
            </div>
          )}

          {/* 1. ID */}
          <div className="space-y-1.5">
            <Label htmlFor="reg-id" className="text-xs font-semibold text-slate-800">
              {role === "COORDINATOR" ? "Coordinator ID" : "Student ID"}
            </Label>
            <Input
              id="reg-id"
              type="text"
              required
              value={form.idNumber}
              onChange={(e) => setForm({ ...form, idNumber: e.target.value })}
              placeholder={role === "COORDINATOR" ? "e.g., P-101" : "e.g., 23********"}
              className="h-11 rounded-xl border-slate-200 bg-white focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600"
            />
          </div>

          {role === "COORDINATOR" && (
            <div className="space-y-1.5">
              <Label htmlFor="reg-coord-code" className="text-xs font-semibold text-slate-800">
                Coordinator Access Code
              </Label>
              <Input
                id="reg-coord-code"
                type="password"
                value={form.coordinatorAccessCode}
                onChange={(e) => setForm({ ...form, coordinatorAccessCode: e.target.value })}
                placeholder="Provided by department admin (if enabled)"
                className="h-11 rounded-xl border-slate-200 bg-white focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600"
              />
            </div>
          )}

          {/* 2. Full Name */}
          <div className="space-y-1.5">
            <Label htmlFor="reg-name" className="text-xs font-semibold text-slate-800">
              Full Name
            </Label>
            <Input
              id="reg-name"
              type="text"
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder={role === "COORDINATOR" ? "e.g., Prof. Elena Reyes" : "e.g., Juan Dela Cruz"}
              className="h-11 rounded-xl border-slate-200 bg-white focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600"
            />
          </div>

          {/* 3. Email */}
          <div className="space-y-1.5">
            <Label htmlFor="reg-email" className="text-xs font-semibold text-slate-800">
              Email Address
            </Label>
            <Input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="e.g., student@university.edu"
              className="h-11 rounded-xl border-slate-200 bg-white focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600"
            />
          </div>

          {/* 4. Password */}
          <div className="space-y-1.5">
            <Label htmlFor="reg-password" className="text-xs font-semibold text-slate-800">
              Password
            </Label>
            <div className="relative">
              <Input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 6 characters"
                className="h-11 rounded-xl border-slate-200 bg-white focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* 5. Confirm Password */}
          <div className="space-y-1.5">
            <Label htmlFor="reg-confirm-password" className="text-xs font-semibold text-slate-800">
              Confirm Password
            </Label>
            <Input
              id="reg-confirm-password"
              type={showPassword ? "text" : "password"}
              required
              minLength={6}
              autoComplete="new-password"
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              placeholder="Re-enter password"
              className="h-11 rounded-xl border-slate-200 bg-white focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm font-semibold transition shadow-[0_8px_20px_rgba(37,99,235,0.28)] disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-blue-600 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
}
