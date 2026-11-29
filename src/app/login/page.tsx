"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Info } from "lucide-react";
import { AuthSplitShell, GoogleIcon } from "@/components/AuthSplitShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const ERROR_MESSAGES: Record<string, string> = {
  google_not_configured:
    "Google Sign-In needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in your .env file (redirect URI: /api/auth/google/callback).",
  google_auth_cancelled: "Google Sign-In was cancelled. Please try again.",
  google_email_unverified: "Your Google account email must be verified to sign in.",
  google_auth_failed: "Could not complete Google Sign-In. Please try again or use email & password.",
};

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [nextParam, setNextParam] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errCode = params.get("error");
    const next = params.get("next");
    const reset = params.get("reset");
    if (errCode && ERROR_MESSAGES[errCode]) {
      setError(ERROR_MESSAGES[errCode]);
    }
    if (reset === "success") {
      setInfoNotice("Your password has been updated. You can now sign in with your new password.");
    }
    if (next && next.startsWith("/")) {
      setNextParam(next);
    }
  }, []);

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoNotice(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email or password.");
        return;
      }
      const destination = nextParam || data.redirectTo || "/student";
      router.push(destination);
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  function handleGoogleSignIn() {
    const params = new URLSearchParams({
      role: "STUDENT",
      source: "login",
    });
    if (nextParam) params.set("next", nextParam);
    window.location.href = `/api/auth/google?${params.toString()}`;
  }

  return (
    <AuthSplitShell>
      <div className="space-y-6">
        {/* Heading */}
        <div className="space-y-1">
          <h2 className="text-[26px] font-bold tracking-[-0.02em] text-slate-950">
            Welcome Back
          </h2>
          <p className="text-sm text-slate-500">
            Please sign in to your VeroDTR account.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 leading-relaxed">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoNotice && (
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs flex items-start gap-2.5 leading-relaxed">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
            <span>{infoNotice}</span>
          </div>
        )}

        {/* Email & Password Form */}
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-semibold text-slate-800">
              Email Address
            </Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g., student@university.edu"
              className="h-11 rounded-xl border-slate-200 bg-white focus-visible:ring-2 focus-visible:ring-blue-600/20 focus-visible:border-blue-600"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-xs font-semibold text-slate-800">
                Password
              </Label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-slate-400 hover:text-blue-600 transition"
              >
                Forgot Password?
              </Link>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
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

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={keepSignedIn}
              onChange={(e) => setKeepSignedIn(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600 accent-blue-600"
            />
            <span>Keep me signed in</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-full bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm font-semibold transition shadow-[0_8px_20px_rgba(37,99,235,0.28)] disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign In to Your Account"}
          </button>
        </form>

        {/* Clean "or" Divider */}
        <div className="relative flex items-center">
          <div className="flex-1 border-t border-slate-200" />
          <span className="px-3 text-xs font-medium text-slate-400">or</span>
          <div className="flex-1 border-t border-slate-200" />
        </div>

        {/* Clean Continue with Google Pill */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="w-full h-11 rounded-full border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-sm font-semibold transition flex items-center justify-center gap-2.5"
        >
          <GoogleIcon className="w-4 h-4" />
          <span>Continue with Google</span>
        </button>

        <p className="text-center text-xs text-slate-500 pt-1">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-semibold text-blue-600 hover:underline">
            Sign up
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
}
