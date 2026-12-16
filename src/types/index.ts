export interface IllustrativeMetricCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  caption: string;
  accent: "violet" | "blue" | "emerald";
}

export interface IllustrativeSpendPoint {
  month: string;
  baseline: number;
  optimized: number;
}

export interface IllustrativeWorkloadRow {
  id: string;
  workload: string;
  share: string;
  status: string;
}
