"use client";

import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

interface StudentChartRow {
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

interface CoordinatorOverviewChartsProps {
  students: StudentChartRow[];
  reports: ReportChartRow[];
}

const cohortBarConfig: ChartConfig = {
  renderedHrs: {
    label: "Rendered",
    color: "#2563eb",
  },
  completionPct: {
    label: "Completion",
    color: "#60a5fa",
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
  students,
  reports,
}: CoordinatorOverviewChartsProps) {
  const barData = useMemo(() => {
    return students.slice(0, 10).map((s) => {
      const firstName = s.fullName.split(" ")[0] || s.fullName;
      const lastInitial = s.fullName.split(" ").slice(-1)[0]?.[0] || "";
      return {
        name: lastInitial ? `${firstName} ${lastInitial}.` : firstName,
        renderedHrs: Math.round((s.progress.renderedMinutes / 60) * 10) / 10,
      };
    });
  }, [students]);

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
      {/* Left: Cohort Rendered Hours Bar Chart */}
      <Card className="lg:col-span-2 border-neutral-200/80 shadow-none">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle className="text-[15px] font-semibold text-neutral-900">
              Student Hours Progress
            </CardTitle>
            <CardDescription className="mt-1">
              Total OJT hours rendered per enrolled intern
            </CardDescription>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              Rendered Hours
            </span>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {barData.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-xs text-neutral-400">
              No enrolled students yet.
            </div>
          ) : (
            <ChartContainer config={cohortBarConfig} className="h-[240px] w-full">
              <BarChart data={barData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  fontSize={12}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}h`}
                  fontSize={11}
                />
                <ChartTooltip
                  cursor={{ fill: "rgba(241, 245, 249, 0.7)" }}
                  content={<ChartTooltipContent unit=" hrs" />}
                />
                <Bar
                  dataKey="renderedHrs"
                  fill="var(--color-renderedHrs)"
                  radius={[10, 10, 10, 10]}
                  maxBarSize={38}
                />
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      {/* Right: Narrative Reports Breakdown Donut Chart */}
      <Card className="border-neutral-200/80 shadow-none">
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
                  <ChartTooltip content={<ChartTooltipContent hideLabel />} />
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
