"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface DemoSpendPoint {
  month: string;
  current: number;
  optimized: number;
}

interface OverviewSpendChartProps {
  data: readonly DemoSpendPoint[];
}

export function OverviewSpendChart({ data }: OverviewSpendChartProps) {
  return (
    <div
      className="h-72 w-full"
      role="img"
      aria-label="Demo monthly spending bar chart comparing illustrative current spend against illustrative optimized spend"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={[...data]}
          barGap={6}
          margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
        >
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
            cursor={{ fill: "var(--tw-bg-surface-hover)", opacity: 0.6 }}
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
                name === "current"
                  ? "Current Spend (demo)"
                  : "Optimized Spend (demo)";
              return [`$${String(value)} (demo)`, label];
            }}
          />
          <Bar
            dataKey="current"
            fill="#8065E8"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
          <Bar
            dataKey="optimized"
            fill="#45CDB0"
            radius={[6, 6, 0, 0]}
            maxBarSize={28}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
