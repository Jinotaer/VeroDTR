"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

interface StudentChartRow {
  id?: string;
  fullName: string;
  requiredHours: number;
  progress: {
    renderedMinutes: number;
    completionPercent: number;
  };
}

interface ReportChartRow {
  status: string;
}

interface ComplianceChartRow {
  status: string;
}

interface AttendanceChartRow {
  date: string;
  renderedMinutes: number;
  entryMode?: string;
  status: string;
}

interface CoordinatorOverviewChartsProps {
  students: StudentChartRow[];
  reports: ReportChartRow[];
  documents?: ComplianceChartRow[];
  attendanceLogs?: AttendanceChartRow[];
}

const trendChartConfig: ChartConfig = {
  totalHrs: {
    label: "Total Rendered",
    color: "#2563eb",
  },
};

const reportDonutConfig: ChartConfig = {
  approved: {
    label: "Approved",
    color: "#2563eb",
  },
  pending: {
    label: "Pending",
    color: "#60a5fa",
  },
  revision: {
    label: "Revision",
    color: "#fb7185",
  },
};

export function CoordinatorOverviewCharts({
  reports,
  attendanceLogs = [],
}: CoordinatorOverviewChartsProps) {
  // Continuous 14-day department attendance activity trend (AreaChart)
  const trendData = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const log of attendanceLogs) {
      if (log.status === "REJECTED") continue;
      byDate.set(log.date, (byDate.get(log.date) || 0) + log.renderedMinutes);
    }

    const days: { dateKey: string; label: string; totalHrs: number }[] = [];
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const key = `${y}-${m}-${day}`;
      const mins = byDate.get(key) || 0;
      days.push({
        dateKey: key,
        label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        totalHrs: Math.round((mins / 60) * 10) / 10,
      });
    }
    return days;
  }, [attendanceLogs]);

  const livePunches = attendanceLogs.filter((l) => l.entryMode !== "MANUAL").length;
  const manualEntries = attendanceLogs.filter((l) => l.entryMode === "MANUAL").length;
  const total14dHrs = Math.round(trendData.reduce((acc, d) => acc + d.totalHrs, 0) * 10) / 10;

  // Original Report Reviews Donut Chart data
  const approvedCount = reports.filter((r) => r.status === "APPROVED").length;
  const pendingCount = reports.filter((r) => r.status === "SUBMITTED").length;
  const revisionCount = reports.filter((r) => r.status === "NEEDS_REVISION").length;
  const totalReports = reports.length;

  const pieData =
    totalReports > 0
      ? [
          { name: "approved", value: approvedCount, color: "#2563eb" },
          { name: "pending", value: pendingCount, color: "#60a5fa" },
          { name: "revision", value: revisionCount, color: "#fb7185" },
        ]
      : [{ name: "empty", value: 1, color: "#e2e8f0" }];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Left: 14-Day Department Hours Area Trend Chart */}
      <Card className="lg:col-span-2 border-neutral-200/80 flex flex-col">
        <CardHeader className="flex-row items-start justify-between gap-3 space-y-0 pb-2">
          <div>
            <CardTitle className="text-[15px] font-semibold text-neutral-900">
              Department Attendance Trend
            </CardTitle>
            <CardDescription className="mt-1">
              Combined OJT hours logged across all interns over the last 14 days
            </CardDescription>
          </div>
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-medium tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {livePunches} Live
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 text-[11px] font-medium tabular-nums">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              {manualEntries} Manual
            </span>
          </div>
        </CardHeader>

        <CardContent className="pt-3 flex-1 flex flex-col justify-between">
          <ChartContainer config={trendChartConfig} className="h-[240px] w-full">
            <AreaChart data={trendData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="coordHoursGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.26} />
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                interval={2}
                fontSize={11}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `${v}h`}
                fontSize={11}
                domain={[0, (dataMax: number) => Math.max(8, Math.ceil(dataMax + 2))]}
              />
              <ChartTooltip
                cursor={{ stroke: "#93c5fd", strokeWidth: 1.5, strokeDasharray: "3 3" }}
                content={<ChartTooltipContent unit=" hrs" />}
              />
              <Area
                type="monotone"
                dataKey="totalHrs"
                stroke="#2563eb"
                strokeWidth={2.25}
                fill="url(#coordHoursGradient)"
                dot={{ r: 3, fill: "#2563eb", strokeWidth: 0 }}
                activeDot={{ r: 5, fill: "#2563eb", stroke: "#ffffff", strokeWidth: 2 }}
              />
            </AreaChart>
          </ChartContainer>

          <div className="mt-3 pt-3 border-t border-neutral-100 flex items-center justify-between text-xs text-neutral-500">
            <span>
              14-day total:{" "}
              <strong className="font-semibold text-neutral-900 tabular-nums">
                {total14dHrs} hrs
              </strong>
            </span>
            <Link
              href="/coordinator/attendance"
              className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700 transition"
            >
              Open Attendance Monitor
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Right: Original Report Reviews Donut Chart */}
      <Card className="border-neutral-200/80">
        <CardHeader className="pb-2">
          <CardTitle className="text-[15px] font-semibold text-neutral-900">
            Report Reviews
          </CardTitle>
          <CardDescription>Distribution of submitted narrative reports</CardDescription>
        </CardHeader>
        <CardContent className="pt-2 flex flex-col items-center">
          <div className="relative w-full h-[185px]">
            <ChartContainer config={reportDonutConfig} className="h-full w-full">
              <PieChart>
                {totalReports > 0 && (
                  <ChartTooltip content={<ChartTooltipContent hideLabel unit=" reports" />} />
                )}
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={78}
                  paddingAngle={totalReports > 0 ? 3 : 0}
                  strokeWidth={0}
                >
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-neutral-950">
                {totalReports}
              </span>
              <span className="text-[11px] text-neutral-400">reports</span>
            </div>
          </div>

          <div className="w-full grid grid-cols-3 gap-2 pt-3 border-t border-neutral-100 text-center">
            <div>
              <div className="flex items-center justify-center gap-1 text-[11px] text-neutral-500">
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                Approved
              </div>
              <div className="text-xs font-semibold tabular-nums text-neutral-900 mt-0.5">
                {approvedCount}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-[11px] text-neutral-500">
                <span className="w-2 h-2 rounded-full bg-blue-400" />
                Pending
              </div>
              <div className="text-xs font-semibold tabular-nums text-neutral-900 mt-0.5">
                {pendingCount}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-[11px] text-neutral-500">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                Revision
              </div>
              <div className="text-xs font-semibold tabular-nums text-neutral-900 mt-0.5">
                {revisionCount}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
