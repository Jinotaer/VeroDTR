"use client";

import React, { useEffect, useState } from "react";
import { Copy, Check, RefreshCw, Link2, Building2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface InviteInfo {
  departmentName: string;
  inviteCode: string;
  coordinatorName: string;
  studentCount: number;
}

export function CoordinatorInviteCard() {
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => {
    fetch("/api/coordinator/invite")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.inviteCode) setInfo(data);
      })
      .catch(() => {});
  }, []);

  if (!info) return null;

  async function handleCopy(type: "code" | "link") {
    if (!info) return;
    const text =
      type === "code"
        ? info.inviteCode
        : `${window.location.origin}/register?code=${encodeURIComponent(info.inviteCode)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  async function handleRegenerate() {
    setRegenerating(true);
    try {
      const res = await fetch("/api/coordinator/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "regenerate" }),
      });
      if (res.ok) {
        const data = await res.json();
        setInfo((prev) =>
          prev ? { ...prev, inviteCode: data.inviteCode, departmentName: data.departmentName } : prev
        );
      }
    } finally {
      setRegenerating(false);
    }
  }

  return (
    <Card className="border-blue-200/80 bg-gradient-to-r from-[#EFF6FF] via-white to-[#F8FAFF] shadow-none">
      <CardContent className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
            <Building2 className="w-3.5 h-3.5" />
            <span>{info.departmentName}</span>
            <span className="text-slate-300">&middot;</span>
            <span className="text-slate-500 font-medium">
              {info.studentCount} {info.studentCount === 1 ? "intern" : "interns"} enrolled
            </span>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-xs text-slate-500">Department Join Code:</span>
            <code className="px-3 py-1 rounded-lg bg-white border border-blue-200 font-mono text-sm font-bold tracking-wider text-slate-950 select-all">
              {info.inviteCode}
            </code>
          </div>
          <p className="text-[11px] text-slate-500">
            Share this code or invite link with students in your college department so they automatically enroll under your workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            size="sm"
            onClick={() => handleCopy("code")}
            className="h-9 rounded-lg px-3.5"
          >
            {copied === "code" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied === "code" ? "Copied Code" : "Copy Code"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleCopy("link")}
            className="h-9 rounded-lg px-3.5 border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            {copied === "link" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Link2 className="w-3.5 h-3.5" />}
            {copied === "link" ? "Link Copied" : "Copy Invite Link"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={regenerating}
            onClick={handleRegenerate}
            title="Generate a new invite code"
            className="h-9 rounded-lg text-slate-500 hover:text-slate-900"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
