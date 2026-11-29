"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertCircle, Users, Clock, Building2, ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";

interface JoinCohortClientProps {
  cohort: {
    id: string;
    name: string;
    course: string;
    section: string;
    academicTerm: string;
    requiredHours: number;
    inviteCode: string;
    coordinatorName: string;
    departmentName: string;
    studentCount: number;
  };
  viewer: {
    role: string;
    fullName: string;
    alreadyInCohort: boolean;
  } | null;
}

export function JoinCohortClient({ cohort, viewer }: JoinCohortClientProps) {
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleJoin() {
    setJoining(true);
    setError(null);
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(cohort.inviteCode)}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not join cohort.");
        return;
      }
      router.push("/student");
      router.refresh();
    } catch {
      setError("Network error while joining cohort.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EBF3FF] via-[#F4F7FC] to-white flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-[0_16px_44px_rgba(37,99,235,0.1)] overflow-hidden">
        {/* Top Brand Banner */}
        <div className="px-6 pt-6 pb-5 bg-gradient-to-br from-[#EFF6FF] to-white border-b border-slate-100">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 font-bold text-slate-950 text-sm">
              <BrandLogo size={28} variant="tile" className="rounded-lg shadow-xs" />
              <span>VeroDTR</span>
            </Link>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white border border-blue-200 text-blue-700">
              OJT Cohort Invite
            </span>
          </div>

          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-950">{cohort.name}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {cohort.course} &middot; {cohort.section} &middot; {cohort.academicTerm}
          </p>
        </div>

        <div className="p-6 space-y-5">
          {/* Cohort Meta */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
              <div className="text-slate-400 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-blue-600" />
                Coordinator
              </div>
              <div className="mt-1 font-semibold text-slate-900">{cohort.coordinatorName}</div>
              <div className="text-[11px] text-slate-500 truncate">{cohort.departmentName}</div>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
              <div className="text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                Requirement
              </div>
              <div className="mt-1 font-semibold text-slate-900">
                {cohort.requiredHours} OJT Hours
              </div>
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <Users className="w-3 h-3" />
                {cohort.studentCount} enrolled
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {viewer?.role === "STUDENT" ? (
            viewer.alreadyInCohort ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>You are already enrolled in {cohort.name}.</span>
                </div>
                <Button asChild className="w-full h-11 rounded-xl">
                  <Link href="/student">
                    Open Student Portal
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-slate-500 text-center">
                  Signed in as <strong className="text-slate-800">{viewer.fullName}</strong>
                </p>
                <Button
                  type="button"
                  disabled={joining}
                  onClick={handleJoin}
                  className="w-full h-11 rounded-xl text-sm font-semibold"
                >
                  {joining ? "Joining Cohort..." : `Join ${cohort.name}`}
                </Button>
              </div>
            )
          ) : viewer?.role === "COORDINATOR" ? (
            <div className="space-y-3 text-center">
              <p className="text-xs text-slate-500">
                You are signed in as a Coordinator. Share this link with students so they can join this cohort.
              </p>
              <Button variant="outline" asChild className="w-full h-10 rounded-xl">
                <Link href="/coordinator/cohorts">Back to OJT Cohorts</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <Button asChild className="w-full h-11 rounded-xl text-sm font-semibold">
                <Link href={`/register?code=${encodeURIComponent(cohort.inviteCode)}`}>
                  Create Student Account &amp; Join
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
              <Button variant="outline" asChild className="w-full h-10 rounded-xl">
                <Link href={`/login?next=${encodeURIComponent(`/join/${cohort.inviteCode}`)}`}>
                  Already have an account? Sign in
                </Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
