"use client";

import React from "react";
import { WifiOff, RefreshCw } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-[#F4F7FC] flex items-center justify-center p-6">
      <div className="max-w-sm w-full rounded-2xl bg-white border border-neutral-200/80 shadow-sm p-8 text-center space-y-5">
        <div className="flex items-center justify-center gap-2">
          <BrandLogo size={32} variant="tile" className="rounded-xl shadow-xs" />
          <span className="text-base font-bold tracking-tight text-slate-950">VeroDTR</span>
        </div>

        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <WifiOff className="w-6 h-6" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-semibold text-neutral-950">You&apos;re offline</h1>
          <p className="text-xs text-neutral-500 leading-relaxed">
            VeroDTR needs an internet connection to lock live server timestamps and sync your OJT
            records. Once you reconnect, you can also submit a Manual Correction if you missed a
            punch.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="w-full h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Try Again
        </button>
      </div>
    </div>
  );
}
