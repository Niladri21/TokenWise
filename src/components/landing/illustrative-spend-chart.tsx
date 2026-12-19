"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { IllustrativeSpendPoint } from "@/types";

interface IllustrativeSpendChartProps {
  data: IllustrativeSpendPoint[];
}

export function IllustrativeSpendChart({ data }: IllustrativeSpendChartProps) {
  return (
    <div
      className="h-64 w-full"
      role="img"
      aria-label="Illustrative area chart comparing placeholder baseline monthly spend against an illustrative optimized scenario"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 8, right: 12, left: -8, bottom: 0 }}
        >
          <defs>
            <linearGradient id="illustrativeBaseline" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8065E8" stopOpacity={0.34} />
              <stop offset="95%" stopColor="#8065E8" stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="illustrativeOptimized" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#5798F7" stopOpacity={0.34} />
              <stop offset="95%" stopColor="#5798F7" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--tw-border-subtle)"
            vertical={false}
          />
          <XAxis
            dataKey="month"
            stroke="var(--tw-text-muted)"
            fontSize={12}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="var(--tw-text-muted)"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => `$${value}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--tw-bg-surface)",
              border: "1px solid var(--tw-border-default)",
              borderRadius: "0.75rem",
              fontSize: "12px",
              color: "var(--tw-text-primary)",
              boxShadow: "var(--tw-shadow-card)",
            }}
            labelStyle={{ color: "var(--tw-text-primary)", fontWeight: 600 }}
            formatter={(value, name) => {
              const label =
                name === "baseline"
                  ? "Illustrative Baseline"
                  : "Illustrative Target";
              return [`$${String(value)} (illustrative)`, label];
            }}
          />
          <Area
            type="monotone"
            dataKey="baseline"
            stroke="#8065E8"
            strokeWidth={2}
            fill="url(#illustrativeBaseline)"
          />
          <Area
            type="monotone"
            dataKey="optimized"
            stroke="#5798F7"
            strokeWidth={2}
            fill="url(#illustrativeOptimized)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
