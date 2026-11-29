import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, roleHomePath } from "@/lib/auth";
import { LandingFaq } from "@/components/LandingFaq";
import { BrandLogo } from "@/components/BrandLogo";
import { HeroGadgetShowcase } from "@/components/HeroGadgetShowcase";
import {
  Clock,
  ArrowUpRight,
  CheckCircle2,
  QrCode,
  Camera,
  FileText,
  GraduationCap,
  ShieldCheck,
  Building2,
  Bell,
} from "lucide-react";

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    redirect(roleHomePath(user.role));
  }

  return (
    <div className="min-h-screen bg-white text-slate-950 selection:bg-blue-100 selection:text-blue-900">
      {/* HERO SECTION — Soft Luminous Sky-Mist Gradient */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#D7E8FF] via-[#ECF4FF] to-white">
        {/* Soft atmospheric cloud glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[920px] h-[420px] rounded-full bg-white/70 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-48 -left-24 w-[420px] h-[340px] rounded-full bg-blue-300/35 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-52 -right-24 w-[420px] h-[340px] rounded-full bg-sky-300/35 blur-3xl"
        />

        {/* Floating Pill Navbar */}
        <header className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-4 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 font-bold text-slate-950 tracking-tight">
            <BrandLogo size={32} variant="tile" className="shadow-sm rounded-xl" />
            <span className="text-base">VeroDTR</span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 rounded-full bg-white/75 backdrop-blur-md border border-white/90 px-1.5 py-1 shadow-[0_2px_12px_rgba(37,99,235,0.06)]">
            <a
              href="#top"
              className="px-4 py-1.5 rounded-full bg-white text-xs font-semibold text-slate-950 shadow-xs"
            >
              Home
            </a>
            <a
              href="#challenges"
              className="px-4 py-1.5 rounded-full text-xs font-medium text-slate-600 hover:text-slate-950 transition"
            >
              Solutions
            </a>
            <a
              href="#features"
              className="px-4 py-1.5 rounded-full text-xs font-medium text-slate-600 hover:text-slate-950 transition"
            >
              Features
            </a>
            <a
              href="#roles"
              className="px-4 py-1.5 rounded-full text-xs font-medium text-slate-600 hover:text-slate-950 transition"
            >
              Portals
            </a>
            <a
              href="#faq"
              className="px-4 py-1.5 rounded-full text-xs font-medium text-slate-600 hover:text-slate-950 transition"
            >
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-medium text-slate-700 hover:text-blue-700 transition"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="px-4 py-2 rounded-full text-xs sm:text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition shadow-[0_4px_14px_rgba(37,99,235,0.3)]"
            >
              Get Started
            </Link>
          </div>
        </header>

        {/* Hero Copy + Dual Pill CTAs */}
        <section id="top" className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-0 text-center">
          <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight text-slate-950 leading-[1.08] max-w-3xl mx-auto">
            Verified OJT Monitoring Built for Modern Campuses
          </h1>
          <p className="mt-5 text-sm sm:text-base text-slate-600 max-w-xl mx-auto leading-relaxed">
            Effortlessly track watermarked AM/PM attendance, export tamper-proof CSC Form 48 DTRs,
            and manage Classroom-style narrative report submissions in minutes.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login"
              className="px-6 py-2.5 rounded-full text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 transition shadow-[0_6px_20px_rgba(37,99,235,0.32)]"
            >
              Try Demo Workspace
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold bg-slate-950 text-white hover:bg-slate-800 transition shadow-sm"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              Create Student Account
            </Link>
          </div>

          {/* Dual-Device Tilted Gadget Showcase (iPad + iPhone) */}
          <HeroGadgetShowcase />
        </section>
      </div>

      {/* SECTION 2 — The OJT Challenge Every Campus Faces (with Signature Blue Center Card) */}
      <section id="challenges" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 leading-tight">
              The OJT Challenge Every Campus Faces
            </h2>
            <p className="mt-3 text-sm text-slate-500 leading-relaxed">
              Paper logbooks, manual CSC Form 48 spreadsheets, and messy Messenger file drops slow
              down students, supervisors, and coordinators alike.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-4 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition self-start md:self-auto"
          >
            See How It Works
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Neutral White */}
          <div className="rounded-3xl bg-[#F4F7FC] border border-slate-200/70 p-6 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-slate-950">Manual DTR Transcription</h3>
              </div>
              <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                Students waste hours copying timestamps into Civil Service Form 48 by hand. VeroDTR
                exports print-ready PDF &amp; Excel DTRs automatically with SHA-256 QR verification.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-3">
                <span>CSC Form 48 Export</span>
                <span className="text-blue-600 font-semibold">PDF &middot; XLSX</span>
              </div>
              <div className="h-14 flex items-end gap-1.5">
                {[35, 50, 40, 65, 55, 85, 95].map((v, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-t-md ${i >= 5 ? "bg-blue-600" : "bg-slate-200"}`}
                    style={{ height: `${v}%` }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Card 2: Signature Electric Blue Featured Card (matching Relink screenshot) */}
          <div className="rounded-3xl bg-gradient-to-b from-[#1D4ED8] via-[#2563EB] to-[#93C5FD] p-6 text-white flex flex-col justify-between gap-6 shadow-[0_20px_45px_rgba(37,99,235,0.22)]">
            <div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-white text-blue-600 flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-white">Tamper-Proof Photo Evidence</h3>
              </div>
              <p className="mt-3 text-xs text-blue-50/95 leading-relaxed">
                Stop gallery cheating with built-in live camera capture that automatically burns the
                exact timestamp, GPS location, and trust badge right into the attendance photo.
              </p>
            </div>
            <div className="rounded-2xl bg-white text-slate-900 p-4 shadow-sm">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 mb-2">
                <span className="inline-flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-blue-600" />
                  Live Watermark Proof
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px]">
                  Verified
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-2 border-t border-slate-100">
                <span className="text-[11px] text-slate-400">SHA-256 Protected</span>
                <span className="text-lg font-bold tabular-nums text-slate-950">100%</span>
              </div>
            </div>
          </div>

          {/* Card 3: Neutral White */}
          <div className="rounded-3xl bg-[#F4F7FC] border border-slate-200/70 p-6 flex flex-col justify-between gap-6">
            <div>
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-bold text-slate-950">Scattered Narrative Reports</h3>
              </div>
              <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                Classroom-style submission bins notify every student instantly, let them Turn In or
                Unsubmit, and let coordinators read PDF &amp; DOCX files inline with sticky grading.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200/80 p-4">
              <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 mb-3">
                <span>Submission Bins</span>
                <span className="text-emerald-600 font-semibold">Auto-Notify</span>
              </div>
              <div className="h-14 flex items-end gap-1.5">
                {[45, 55, 60, 50, 75, 90, 70].map((v, i) => (
                  <div
                    key={i}
                    className={`flex-1 rounded-t-md ${i === 5 ? "bg-blue-600" : "bg-slate-200"}`}
                    style={{ height: `${v}%` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3 — All the Tools You Need (Soft Mist Canvas + 3 Visual Cards) */}
      <section id="features" className="bg-[#F4F7FC] border-y border-slate-200/70 py-20 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 leading-tight">
              All the Tools You Need for Verified DTR &amp; OJT Monitoring
            </h2>
            <p className="mt-3 text-sm text-slate-500 leading-relaxed">
              Every daily punch, verifiable DTR export, narrative submission, and supervisor
              signature unified in one crisp workspace.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Tool Card 1 */}
            <div className="rounded-3xl bg-white border border-slate-200/70 p-6 flex flex-col justify-between gap-6">
              <div className="rounded-2xl bg-[#F8FAFF] border border-slate-100 p-5 h-44 flex items-end justify-center gap-3">
                {[48, 62, 78, 56, 70].map((h, i) => (
                  <div
                    key={i}
                    className={`w-7 rounded-full ${i === 2 ? "bg-blue-600" : "bg-slate-200/90"}`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-950">Verifiable CSC Form 48 DTR</h3>
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                  Generate official Civil Service Form 48 PDFs and Excel workbooks with embedded
                  QR codes so registrars can verify authenticity in one scan.
                </p>
                <Link
                  href="/login"
                  className="mt-5 inline-flex items-center px-4 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition"
                >
                  Get Started
                </Link>
              </div>
            </div>

            {/* Tool Card 2 */}
            <div className="rounded-3xl bg-white border border-slate-200/70 p-6 flex flex-col justify-between gap-6">
              <div className="rounded-2xl bg-[#F8FAFF] border border-slate-100 p-5 h-44 flex items-end justify-center gap-2">
                {[30, 42, 36, 52, 92, 48, 64, 58].map((h, i) => (
                  <div
                    key={i}
                    className={`w-4 rounded-full ${
                      i === 4 ? "bg-blue-600 shadow-[0_4px_12px_rgba(37,99,235,0.3)]" : "bg-slate-200/90"
                    }`}
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-950">Live Completion Forecasting</h3>
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                  Automatic AM/PM hour calculations, lunch-break fallback, undertime tracking, and a
                  live Projected Finish Date skipping weekends.
                </p>
                <Link
                  href="/login"
                  className="mt-5 inline-flex items-center px-4 py-2 rounded-full bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition shadow-sm"
                >
                  Try Demo Free
                </Link>
              </div>
            </div>

            {/* Tool Card 3 */}
            <div className="rounded-3xl bg-white border border-slate-200/70 p-6 flex flex-col justify-between gap-6">
              <div className="rounded-2xl bg-[#F8FAFF] border border-slate-100 p-5 h-44 flex items-center justify-center">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 shadow-xs">
                    <GraduationCap className="w-5 h-5" />
                  </span>
                  <span className="w-6 h-px bg-blue-300" />
                  <span className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                    <QrCode className="w-6 h-6" />
                  </span>
                  <span className="w-6 h-px bg-blue-300" />
                  <span className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 shadow-xs">
                    <ShieldCheck className="w-5 h-5" />
                  </span>
                </div>
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-950">Classroom Submission Bins</h3>
                <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                  Coordinators post narrative report bins with due dates, students receive instant
                  bell notifications, and files preview cleanly inline.
                </p>
                <Link
                  href="/login"
                  className="mt-5 inline-flex items-center px-4 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition"
                >
                  Explore Portals
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4 — Role Portals (Echoing Relink's Glass Plan Cards) */}
      <section id="roles" className="max-w-6xl mx-auto px-4 sm:px-6 py-20 sm:py-24">
        <div className="text-center max-w-xl mx-auto">
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950">
            Three Dedicated Portals
          </h2>
          <p className="mt-3 text-sm text-slate-500">
            Every stakeholder gets a focused workspace designed for their exact OJT responsibilities.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Student Card */}
          <div className="rounded-3xl bg-[#F8FAFF] border border-slate-200/80 p-7 flex flex-col justify-between gap-6">
            <div>
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600">
                <GraduationCap className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">OJT Student</h3>
              <p className="mt-1 text-xs text-slate-500">
                Daily attendance, DTR exports, and narrative report turn-ins.
              </p>
              <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                {[
                  "4-punch AM/PM clock with auto-watermarked photo proof",
                  "One-click CSC Form 48 PDF & Excel export with QR code",
                  "Live hours charts & Projected Finish Date forecast",
                  "Turn In & Unsubmit narrative reports + bell alerts",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/login"
              className="w-full py-2.5 rounded-full border border-slate-200 bg-white text-center text-xs font-semibold text-slate-900 hover:bg-slate-50 transition"
            >
              Open Student Demo
            </Link>
          </div>

          {/* Coordinator Highlighted Card (Soft Sky-Blue Wash like Relink Pro Card) */}
          <div className="rounded-3xl bg-gradient-to-b from-[#E8F2FF] to-[#F4F8FF] border border-blue-200 p-7 flex flex-col justify-between gap-6 shadow-[0_14px_34px_rgba(37,99,235,0.09)]">
            <div>
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white text-blue-700 text-[11px] font-semibold border border-blue-100">
                  Full Control
                </span>
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">OJT Coordinator</h3>
              <p className="mt-1 text-xs text-slate-600">
                Cohort analytics, Classroom submission bins, and QR auditing.
              </p>
              <ul className="mt-5 space-y-2.5 text-xs text-slate-700">
                {[
                  "Create Narrative Report submission bins with due dates",
                  "Full-page scrollable PDF, DOCX & TXT document viewer",
                  "Cohort progress bar & report review donut charts",
                  "Verify pre-OJT compliance docs & audit DTR QR hashes",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/login"
              className="w-full py-2.5 rounded-full bg-blue-600 text-white text-center text-xs font-semibold hover:bg-blue-700 transition shadow-sm"
            >
              Open Coordinator Demo
            </Link>
          </div>

          {/* Supervisor Card */}
          <div className="rounded-3xl bg-[#F8FAFF] border border-slate-200/80 p-7 flex flex-col justify-between gap-6">
            <div>
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600">
                <Building2 className="w-5 h-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-950">Company Supervisor</h3>
              <p className="mt-1 text-xs text-slate-500">
                Fast attendance verification, photo proof review, and digital sign-off.
              </p>
              <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                {[
                  "Review & approve/reject intern daily time records",
                  "Inspect watermarked camera proof & GPS coordinates",
                  "Draw digital signature once—embedded on official DTRs",
                  "Monitor assigned interns' remaining hours at a glance",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/login"
              className="w-full py-2.5 rounded-full border border-slate-200 bg-white text-center text-xs font-semibold text-slate-900 hover:bg-slate-50 transition"
            >
              Open Supervisor Demo
            </Link>
          </div>
        </div>
      </section>

      {/* SECTION 5 — Frequently Asked Questions */}
      <section id="faq" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-4 space-y-4">
            <h2 className="text-3xl font-bold tracking-tight text-slate-950 leading-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Everything students, industry supervisors, and university coordinators need to know
              about running VeroDTR.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center px-5 py-2.5 rounded-full bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition shadow-sm"
            >
              Launch Demo
            </Link>
          </div>
          <div className="lg:col-span-8">
            <LandingFaq />
          </div>
        </div>
      </section>

      {/* BOTTOM SKY-BLUE CTA BANNER */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-16">
        <div className="rounded-3xl bg-gradient-to-r from-[#DBEAFE] via-[#EFF6FF] to-[#DBEAFE] border border-blue-200/70 p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-lg">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
              Ready to launch VeroDTR on your campus?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Try all three demo portals right now—no setup required.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/login"
              className="px-6 py-3 rounded-full bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition shadow-sm"
            >
              Open Demo Workspace
            </Link>
            <Link
              href="/register"
              className="px-6 py-3 rounded-full bg-white text-slate-900 border border-slate-200 text-sm font-semibold hover:bg-slate-50 transition"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>

      {/* CLEAN FOOTER */}
      <footer className="border-t border-slate-200/80 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-900">
            <BrandLogo size={24} variant="tile" />
            VeroDTR
          </div>
          <div className="flex items-center gap-5">
            <a href="#challenges" className="hover:text-slate-900">
              Solutions
            </a>
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#roles" className="hover:text-slate-900">
              Portals
            </a>
            <Link href="/login" className="hover:text-slate-900">
              Sign in
            </Link>
          </div>
          <div className="flex items-center gap-1.5 text-slate-400">
            <Bell className="w-3.5 h-3.5" />
            <FileText className="w-3.5 h-3.5" />
            <span>OJT Monitoring &amp; Verifiable DTR</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
