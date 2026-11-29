import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { HeroGadgetShowcase } from "@/components/HeroGadgetShowcase";

export function GoogleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

interface AuthSplitShellProps {
  children: React.ReactNode;
}

export function AuthSplitShell({ children }: AuthSplitShellProps) {
  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-b from-[#D7E8FF] via-[#ECF4FF] to-white text-slate-950 selection:bg-blue-100 selection:text-blue-900">
      {/* Soft luminous cloud accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/4 w-[620px] h-[420px] rounded-full bg-white/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 w-[520px] h-[420px] rounded-full bg-blue-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/3 -left-24 w-[380px] h-[380px] rounded-full bg-sky-200/45 blur-3xl"
      />

      <div className="relative z-10 min-h-screen max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 xl:gap-14 items-center">
        {/* LEFT EDITORIAL + EXACT LANDING PAGE DUAL-DEVICE SHOWCASE */}
        <div className="hidden lg:flex lg:col-span-7 flex-col justify-center py-8">
          {/* Top Brand + Copy */}
          <div className="space-y-6 pr-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 font-bold text-slate-950 tracking-tight hover:opacity-90 transition"
            >
              <BrandLogo size={36} variant="tile" className="rounded-xl shadow-sm" />
              <span className="text-xl">VeroDTR</span>
            </Link>

            <div className="space-y-3 max-w-xl">
              <h1 className="text-4xl xl:text-[44px] font-bold tracking-[-0.025em] leading-[1.1] text-[#0B1221]">
                Verified OJT Monitoring Built for Modern Campuses
              </h1>
              <p className="text-[15px] text-slate-600 leading-relaxed max-w-lg">
                Effortlessly track watermarked AM/PM attendance, export tamper-proof CSC Form 48
                DTRs, and manage OJT cohort narrative report submissions in minutes.
              </p>
            </div>
          </div>

          {/* Centered, Unclipped Landing Page Dual-Device Showcase with white mist fade */}
          <div className="relative mt-6 w-full flex justify-center select-none pointer-events-none">
            <div className="w-[620px] xl:w-[690px] h-[335px] xl:h-[370px] relative overflow-hidden">
              <div className="w-[960px] origin-top-left scale-[0.645] xl:scale-[0.718]">
                <HeroGadgetShowcase variant="auth" />
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white via-white/85 to-transparent z-30"
              />
            </div>
          </div>
        </div>

        {/* RIGHT ELEVATED AUTH CARD */}
        <div className="lg:col-span-5 flex flex-col justify-center py-8 sm:py-10">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center justify-center mb-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 font-bold text-slate-950 tracking-tight"
            >
              <BrandLogo size={34} variant="tile" className="rounded-xl shadow-sm" />
              <span className="text-xl">VeroDTR</span>
            </Link>
          </div>

          <div className="w-full max-w-[440px] mx-auto rounded-2xl bg-white p-7 sm:p-9 shadow-[0_24px_60px_rgba(15,23,42,0.10)]">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
