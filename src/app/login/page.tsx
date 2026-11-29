"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, Building2, ShieldCheck, AlertCircle } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEMO_ACCOUNTS = [
  {
    label: "Student",
    name: "Juan Dela Cruz",
    email: "student@ojt.edu",
    password: "password123",
    icon: GraduationCap,
  },
  {
    label: "Supervisor",
    name: "Engr. Marco Villanueva",
    email: "supervisor@company.com",
    password: "password123",
    icon: Building2,
  },
  {
    label: "Coordinator",
    name: "Prof. Elena Reyes",
    email: "coordinator@ojt.edu",
    password: "password123",
    icon: ShieldCheck,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submitLogin(loginEmail: string, loginPassword: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed.");
        return;
      }
      router.push(data.redirectTo || "/student");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitLogin(email, password);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EBF3FF] via-[#F4F7FC] to-white flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-slate-200/80 shadow-[0_12px_36px_rgba(37,99,235,0.08)]">
        <CardHeader className="pb-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={38} variant="tile" className="shadow-sm rounded-xl" />
            <div>
              <CardTitle className="text-lg">Sign in to VeroDTR</CardTitle>
              <CardDescription className="mt-0.5">
                Attendance, CSC Form 48 DTR &amp; Narrative Reports
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Email address</Label>
              <Input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@ojt.edu"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full" size="lg">
              {loading ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <div className="pt-5 border-t">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Quick Demo Sign-In
            </p>
            <div className="grid grid-cols-1 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.password);
                      submitLogin(acc.email, acc.password);
                    }}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border hover:border-slate-400 hover:bg-muted/50 text-left transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 text-slate-700" />
                      <div>
                        <div className="text-xs font-semibold text-foreground">{acc.label} Portal</div>
                        <div className="text-[11px] text-muted-foreground">
                          {acc.name} ({acc.email})
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-indigo-600">Enter &rarr;</span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            New OJT student?{" "}
            <Link href="/register" className="font-semibold text-foreground hover:underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
