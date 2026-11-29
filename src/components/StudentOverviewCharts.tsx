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
  ReferenceLine,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

interface AttendanceItem {
  date: string;
  renderedMinutes: number;
  status: string;
}

interface StudentOverviewChartsProps {
  logs: AttendanceItem[];
  approvedMinutes: number;
  pendingMinutes: number;
  remainingMinutes: number;
  completionPercent: number;
  requiredHours: number;
}

const barChartConfig: ChartConfig = {
  approvedHrs: {
    label: "Approved",
    color: "#2563eb", // Relink Royal Blue
  },
  pendingHrs: {
    label: "Pending",
    color: "#93c5fd", // Soft Cloud Sky Blue
  },
};

const donutChartConfig: ChartConfig = {
  approved: {
    label: "Approved",
    color: "#2563eb",
  },
  pending: {
    label: "Pending",
    color: "#93c5fd",
  },
  remaining: {
    label: "Remaining",
    color: "#e2e8f0",
  },
};

export function StudentOverviewCharts({
  logs,
  approvedMinutes,
  pendingMinutes,
  remainingMinutes,
  completionPercent,
  requiredHours,
}: StudentOverviewChartsProps) {
  const dailyData = useMemo(() => {
    return [...logs]
      .filter((l) => l.status !== "REJECTED")
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-12)
      .map((l) => {
        const d = new Date(`${l.date}T00:00:00`);
        const label = Number.isNaN(d.getTime())
          ? l.date
          : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
        const hrs = Math.round((l.renderedMinutes / 60) * 100) / 100;
        return {
          label,
          approvedHrs: l.status === "APPROVED" ? hrs : 0,
          pendingHrs: l.status === "PENDING" ? hrs : 0,
        };
      });
  }, [logs]);

  const approvedHrs = Math.round((approvedMinutes / 60) * 10) / 10;
  const pendingHrs = Math.round((pendingMinutes / 60) * 10) / 10;
  const remainingHrs = Math.round((remainingMinutes / 60) * 10) / 10;

  const pieData = [
    { name: "approved", label: "Approved", value: Math.max(0, approvedHrs), color: "#2563eb" },
    { name: "pending", label: "Pending", value: Math.max(0, pendingHrs), color: "#93c5fd" },
    {
      name: "remaining",
      label: "Remaining",
      value: Math.max(0, remainingHrs),
      color: "#e2e8f0",
    },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Daily Hours Bar Chart */}
      <Card className="lg:col-span-2">
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle className="text-[15px] font-semibold text-neutral-900">
              Daily Hours Overview
            </CardTitle>
            <CardDescription className="mt-1">
              Recent rendered hours per shift against your 8h daily target
            </CardDescription>
          </div>
          <div className="hidden sm:flex items-center gap-3 text-xs text-neutral-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              Approved
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-300" />
              Pending
            </span>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          {dailyData.length === 0 ? (
            <div className="h-[240px] flex items-center justify-center text-xs text-neutral-400">
              No attendance shifts recorded yet.
            </div>
          ) : (
            <ChartContainer config={barChartConfig} className="h-[240px] w-full">
              <BarChart data={dailyData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  fontSize={11}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `${v}h`}
                  fontSize={11}
                  domain={[0, (dataMax: number) => Math.max(9, Math.ceil(dataMax + 1))]}
                />
                <ReferenceLine y={8} stroke="#cbd5e1" strokeDasharray="4 4" />
                <ChartTooltip
                  cursor={{ fill: "rgba(241, 245, 249, 0.7)" }}
                  content={<ChartTooltipContent unit=" hrs" />}
                />
                <Bar
                  dataKey="approvedHrs"
                  stackId="hrs"
                  fill="var(--color-approvedHrs)"
                  radius={[8, 8, 8, 8]}
                  maxBarSize={26}
                />
                <Bar
                  dataKey="pendingHrs"
                  stackId="hrs"
                  fill="var(--color-pendingHrs)"
                  radius={[8, 8, 8, 8]}
                  maxBarSize={26}
                />
              </BarChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      {/* OJT Progress Breakdown Donut Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-[15px] font-semibold text-neutral-900">
            OJT Completion
          </CardTitle>
          <CardDescription>
            Breakdown toward your {requiredHours}-hour requirement
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-2 flex flex-col items-center">
          <div className="relative w-full h-[185px]">
            <ChartContainer config={donutChartConfig} className="h-full w-full">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent hideLabel unit=" hrs" />} />
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={78}
                  paddingAngle={2}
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
                {completionPercent}%
              </span>
              <span className="text-[11px] text-neutral-400">completed</span>
            </div>
          </div>

          <div className="w-full grid grid-cols-3 gap-2 pt-3 border-t border-neutral-100 text-center">
            <div>
              <div className="flex items-center justify-center gap-1 text-[11px] text-neutral-500">
                <span className="w-2 h-2 rounded-full bg-blue-600" />
                Approved
              </div>
              <div className="text-xs font-semibold tabular-nums text-neutral-900 mt-0.5">
                {approvedHrs}h
              </div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-[11px] text-neutral-500">
                <span className="w-2 h-2 rounded-full bg-blue-300" />
                Pending
              </div>
              <div className="text-xs font-semibold tabular-nums text-neutral-900 mt-0.5">
                {pendingHrs}h
              </div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-[11px] text-neutral-500">
                <span className="w-2 h-2 rounded-full bg-neutral-200" />
                Left
              </div>
              <div className="text-xs font-semibold tabular-nums text-neutral-900 mt-0.5">
                {remainingHrs}h
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
