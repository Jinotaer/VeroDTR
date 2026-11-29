import React from "react";
import { BrandLogo } from "@/components/BrandLogo";
import {
  Search,
  Home,
  CalendarClock,
  FileText,
  FolderCheck,
  PanelLeft,
  Bell,
  Clock,
  Download,
  ChevronRight,
} from "lucide-react";

const DAILY_BARS = [
  { label: "Nov 2", height: 74, pending: false },
  { label: "Nov 3", height: 78, pending: false },
  { label: "Nov 4", height: 68, pending: false },
  { label: "Nov 5", height: 80, pending: false },
  { label: "Nov 6", height: 78, pending: false },
  { label: "Nov 9", height: 82, pending: false },
  { label: "Nov 11", height: 76, pending: true },
  { label: "Nov 13", height: 78, pending: true },
  { label: "Nov 18", height: 72, pending: true },
];

export function HeroGadgetShowcase({
  variant = "hero",
}: {
  variant?: "hero" | "auth";
}) {
  return (
    <div
      className={
        variant === "auth"
          ? "relative w-full"
          : "relative mt-10 sm:mt-14 max-w-5xl mx-auto"
      }
    >
      {/* Bottom-only clip stage with generous top/side breathing room so top bezels never clip */}
      <div className="relative pt-6 sm:pt-8 px-4 sm:px-8 h-[420px] sm:h-[465px] md:h-[485px] overflow-hidden">
        {/* LEFT BACK DEVICE — iPhone / Mobile Menu peeking behind on the left */}
        <div
          aria-hidden="true"
          className="hidden md:block absolute left-8 lg:left-14 top-20 lg:top-24 w-[210px] lg:w-[235px] z-10 select-none"
          style={{
            transform: "perspective(1400px) rotateX(10deg) skewX(5deg)",
            transformOrigin: "top center",
          }}
        >
          <div className="rounded-[32px] bg-slate-950 p-[7px] ring-2 ring-slate-300/90 shadow-[0_24px_60px_rgba(15,23,42,0.22)]">
            <div className="rounded-[25px] bg-[#F8FAFD] overflow-hidden text-left h-[460px] border border-slate-200/60 flex flex-col">
              {/* Mobile Header */}
              <div className="px-4 pt-5 pb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-slate-900 text-xs">
                  <BrandLogo size={20} variant="tile" />
                  <span>VeroDTR</span>
                </div>
                <PanelLeft className="w-3.5 h-3.5 text-slate-400" />
              </div>

              {/* Search Input */}
              <div className="px-3.5 pb-3">
                <div className="flex items-center gap-1.5 rounded-lg bg-white border border-slate-200/80 px-2.5 py-1.5 text-[10px] text-slate-400">
                  <Search className="w-3 h-3" />
                  <span>Search</span>
                </div>
              </div>

              {/* Menu Label + Nav */}
              <div className="px-3.5 space-y-1 text-[11px]">
                <div className="px-2 pb-1 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                  Menu
                </div>
                <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg bg-blue-50 text-blue-700 font-semibold">
                  <Home className="w-3.5 h-3.5" />
                  <span>Overview</span>
                </div>
                <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-600">
                  <CalendarClock className="w-3.5 h-3.5 text-slate-400" />
                  <span>Attendance &amp; DTR</span>
                </div>
                <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-600">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>Narrative Reports</span>
                </div>
                <div className="flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-600">
                  <FolderCheck className="w-3.5 h-3.5 text-slate-400" />
                  <span>Compliance Docs</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FRONT MAIN DEVICE — iPad / Tablet Portal */}
        <div
          className="relative z-20 mx-auto md:ml-auto md:mr-4 lg:mr-6 w-full md:w-[80%] lg:w-[78%] select-none"
          style={{
            transform: "perspective(1600px) rotateX(8deg) skewX(4.5deg)",
            transformOrigin: "top center",
          }}
        >
          <div className="rounded-[28px] sm:rounded-[34px] bg-slate-950 p-2 sm:p-3 ring-2 ring-slate-300/90 shadow-none md:shadow-[-20px_18px_36px_-10px_rgba(15,23,42,0.18)]">
            <div className="rounded-[20px] sm:rounded-[24px] bg-[#F6F8FC] overflow-hidden text-left grid grid-cols-1 sm:grid-cols-12 min-h-[470px] sm:min-h-[510px] border border-slate-200/70">
              {/* Tablet Sidebar */}
              <div className="hidden sm:flex sm:col-span-3 flex-col justify-between p-3.5 border-r border-slate-200/70 bg-[#F6F8FC]">
                <div>
                  <div className="flex items-center justify-between pb-3">
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 text-xs">
                      <BrandLogo size={20} variant="tile" />
                      <span>VeroDTR</span>
                    </div>
                    <PanelLeft className="w-3.5 h-3.5 text-slate-400" />
                  </div>

                  <div className="flex items-center gap-1.5 rounded-lg bg-white border border-slate-200/80 px-2.5 py-1.5 text-[10px] text-slate-400 mb-3">
                    <Search className="w-3 h-3" />
                    <span>Search</span>
                  </div>

                  <div className="space-y-0.5 text-[10.5px]">
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 font-semibold">
                      <Home className="w-3 h-3" />
                      <span>Overview</span>
                    </div>
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600">
                      <CalendarClock className="w-3 h-3 text-slate-400" />
                      <span>Attendance &amp; DTR</span>
                    </div>
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600">
                      <FileText className="w-3 h-3 text-slate-400" />
                      <span>Narrative Reports</span>
                    </div>
                    <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-slate-600">
                      <FolderCheck className="w-3 h-3 text-slate-400" />
                      <span>Compliance Docs</span>
                    </div>
                  </div>
                </div>

                {/* User Footer */}
                <div className="flex items-center gap-2 pt-3 border-t border-slate-200/70 pb-8">
                  <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-[9px] font-semibold flex items-center justify-center shrink-0">
                    JD
                  </span>
                  <div className="text-[9.5px] leading-tight truncate">
                    <div className="font-semibold text-slate-800 truncate">Juan Dela Cruz</div>
                    <div className="text-slate-400 truncate">student@ojt.edu</div>
                  </div>
                </div>
              </div>

              {/* Tablet Main Content */}
              <div className="sm:col-span-9 bg-white flex flex-col">
                {/* Top Breadcrumb Bar */}
                <div className="px-4 sm:px-5 py-2.5 border-b border-slate-100 flex items-center justify-between gap-2 text-[10px]">
                  <div className="flex items-center gap-1 text-slate-500 shrink-0">
                    <span className="font-semibold text-slate-800">Student Portal</span>
                    <ChevronRight className="w-3 h-3 text-slate-300" />
                    <span>Overview</span>
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="hidden md:inline text-[9.5px] text-slate-400 truncate">
                      BS Information Technology (BSIT 4-1) &middot; Acme Tech Solutions Inc.
                    </span>
                    <span className="relative inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-50 border border-slate-200/70 text-slate-600 shrink-0">
                      <Bell className="w-3 h-3" />
                      <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-blue-600 text-white text-[8px] font-bold flex items-center justify-center">
                        2
                      </span>
                    </span>
                  </div>
                </div>

                {/* Dashboard Body */}
                <div className="p-4 sm:p-5 space-y-3.5">
                  {/* Title + Action Buttons (always single row on sm+) */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm sm:text-base font-bold text-slate-950 tracking-tight">
                        OJT Overview
                      </div>
                      <div className="text-[9.5px] text-slate-400 truncate">
                        Track your rendered hours, completion pace, and recent attendance activity.
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-600 text-white text-[10px] font-semibold shadow-xs">
                        <Clock className="w-3 h-3" />
                        Attendance
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700 text-[10px] font-semibold">
                        <Download className="w-3 h-3" />
                        Export DTR
                      </span>
                    </div>
                  </div>

                  {/* 4 KPI Cards Row */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                      <div className="text-[9px] text-slate-500 font-medium">Total Hours Rendered</div>
                      <div className="mt-1 text-base font-bold text-slate-950 tabular-nums leading-none">
                        63.7 <span className="text-[10px] font-normal text-slate-400">hrs</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-[8.5px]">
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                          +12.7%
                        </span>
                        <span className="text-slate-400">of 500 hrs</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                      <div className="text-[9px] text-slate-500 font-medium">Remaining OJT Hours</div>
                      <div className="mt-1 text-base font-bold text-slate-950 tabular-nums leading-none">
                        436.3 <span className="text-[10px] font-normal text-slate-400">hrs</span>
                      </div>
                      <div className="mt-1.5 text-[8.5px] text-slate-400">
                        <span className="font-semibold text-slate-700">55 days</span> left at pace
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                      <div className="text-[9px] text-slate-500 font-medium">Projected Finish</div>
                      <div className="mt-1 text-[13px] font-bold text-slate-950 leading-none">
                        Feb 12, 2027
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-[8.5px]">
                        <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                          7.9h/day
                        </span>
                        <span className="text-slate-400">avg shift</span>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-white p-2.5">
                      <div className="text-[9px] text-slate-500 font-medium">Host Company</div>
                      <div className="mt-1 text-[11px] font-bold text-slate-950 leading-tight truncate">
                        Acme Tech Solutions
                      </div>
                      <div className="mt-1 text-[8.5px] text-slate-400 truncate">
                        Engr. Marco Villanueva
                      </div>
                    </div>
                  </div>

                  {/* Charts Row: Bar Chart + Donut Chart */}
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                    {/* Daily Hours Overview Bar Chart */}
                    <div className="md:col-span-8 rounded-xl border border-slate-200/80 bg-white p-3">
                      <div className="flex items-start justify-between gap-2 mb-2.5">
                        <div>
                          <div className="text-[11px] font-bold text-slate-900">Daily Hours Overview</div>
                          <div className="text-[8.5px] text-slate-400">
                            Recent rendered hours per shift against your 8h daily target
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-[8.5px] text-slate-500 shrink-0">
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                            Approved
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-300" />
                            Pending
                          </span>
                        </div>
                      </div>

                      <div className="flex items-end gap-2 pt-2">
                        <div className="flex flex-col justify-between h-24 text-[8.5px] text-slate-400 pr-1 pb-4">
                          <span>10h</span>
                          <span>6h</span>
                          <span>3h</span>
                          <span>0h</span>
                        </div>
                        <div className="flex-1 grid grid-cols-9 gap-2 items-end h-24 pb-4 border-b border-slate-100 relative">
                          {DAILY_BARS.map((bar) => (
                            <div key={bar.label} className="h-full flex flex-col items-center justify-end gap-1.5">
                              <div
                                className={`w-2.5 sm:w-3 rounded-full ${
                                  bar.pending ? "bg-blue-300" : "bg-blue-600"
                                }`}
                                style={{ height: `${bar.height}%` }}
                              />
                              <span className="text-[7.5px] text-slate-400 whitespace-nowrap -mb-4">
                                {bar.label}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* OJT Completion Donut Chart */}
                    <div className="md:col-span-4 rounded-xl border border-slate-200/80 bg-white p-3 flex flex-col justify-between">
                      <div>
                        <div className="text-[11px] font-bold text-slate-900">OJT Completion</div>
                        <div className="text-[8.5px] text-slate-400">
                          Breakdown toward 500h goal
                        </div>
                      </div>

                      <div className="my-2 flex items-center justify-center">
                        <div className="relative w-20 h-20">
                          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                            <circle
                              cx="50"
                              cy="50"
                              r="38"
                              fill="none"
                              stroke="#E2E8F0"
                              strokeWidth="12"
                            />
                            <circle
                              cx="50"
                              cy="50"
                              r="38"
                              fill="none"
                              stroke="#93C5FD"
                              strokeWidth="12"
                              strokeDasharray="34 239"
                              strokeDashoffset="-18"
                              strokeLinecap="round"
                            />
                            <circle
                              cx="50"
                              cy="50"
                              r="38"
                              fill="none"
                              stroke="#2563EB"
                              strokeWidth="12"
                              strokeDasharray="24 239"
                              strokeLinecap="round"
                            />
                          </svg>
                          <div className="absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-xs font-bold text-slate-950 tabular-nums leading-none">
                              12.7%
                            </span>
                            <span className="text-[8px] text-slate-400 mt-0.5">completed</span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-slate-100 text-center text-[8px]">
                        <div>
                          <div className="text-slate-400">Approved</div>
                          <div className="font-bold text-slate-800">47.7h</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Pending</div>
                          <div className="font-bold text-slate-800">16h</div>
                        </div>
                        <div>
                          <div className="text-slate-400">Left</div>
                          <div className="font-bold text-slate-800">436.3h</div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Peeking Bottom Section */}
                  <div className="flex items-center justify-between pt-1 text-[10px]">
                    <span className="font-bold text-slate-800">Recent Attendance</span>
                    <span className="text-blue-600 font-semibold">View all &rarr;</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Soft bottom mist fade on hero (auth variant uses true CSS alpha mask-image) */}
        {variant !== "auth" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 z-30 bg-gradient-to-t from-white via-white/75 to-transparent"
          />
        )}
      </div>
    </div>
  );
}
