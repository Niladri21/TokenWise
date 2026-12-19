import { Badge, Card, CardContent, CardHeader } from "@/components/ui/card";
import { IllustrativeSpendChart } from "@/components/landing/illustrative-spend-chart";
import type {
  IllustrativeMetricCard,
  IllustrativeSpendPoint,
  IllustrativeWorkloadRow,
} from "@/types";

const ILLUSTRATIVE_METRICS: IllustrativeMetricCard[] = [
  {
    id: "monthly-spend",
    label: "Monthly LLM Spend",
    value: "$4,800",
    delta: "Illustrative baseline",
    caption: "Sample placeholder figure representing multi-model API usage.",
    accent: "violet",
  },
  {
    id: "optimization-headroom",
    label: "Estimated Optimization Headroom",
    value: "25% – 40%",
    delta: "Illustrative range",
    caption: "Example savings band from model routing and prompt caching.",
    accent: "blue",
  },
  {
    id: "blended-rate",
    label: "Blended Cost / 1M Tokens",
    value: "$3.40",
    delta: "Illustrative sample",
    caption: "Placeholder blended rate before workload-specific modeling.",
    accent: "emerald",
  },
];

const ILLUSTRATIVE_SERIES: IllustrativeSpendPoint[] = [
  { month: "M1", baseline: 3200, optimized: 2400 },
  { month: "M2", baseline: 3750, optimized: 2650 },
  { month: "M3", baseline: 4100, optimized: 2800 },
  { month: "M4", baseline: 4450, optimized: 2950 },
  { month: "M5", baseline: 4800, optimized: 3100 },
];

const ILLUSTRATIVE_WORKLOADS: IllustrativeWorkloadRow[] = [
  {
    id: "support-copilot",
    workload: "Customer Support Copilot",
    share: "42% (illustrative)",
    status: "Routing candidate",
  },
  {
    id: "doc-extraction",
    workload: "Document Extraction Pipeline",
    share: "33% (illustrative)",
    status: "Batch / cache candidate",
  },
  {
    id: "internal-search",
    workload: "Internal Knowledge Q&A",
    share: "25% (illustrative)",
    status: "Balanced tier",
  },
];

const accentDotClasses: Record<IllustrativeMetricCard["accent"], string> = {
  violet: "bg-accent-violet",
  blue: "bg-accent-blue",
  emerald: "bg-accent-emerald",
};

export function AnalyticsPreview() {
  return (
    <section
      id="preview"
      aria-labelledby="preview-heading"
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-blue">
            Analytics Workspace Preview
          </p>
          <h2
            id="preview-heading"
            className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Cost intelligence designed for engineering clarity
          </h2>
        </div>

        <Badge tone="amber" className="w-fit px-3 py-1">
          Illustrative Preview — Placeholder Numbers Only
        </Badge>
      </div>

      {/* KPI placeholder cards */}
      <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
        {ILLUSTRATIVE_METRICS.map((metric) => (
          <Card key={metric.id}>
            <CardHeader>
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${accentDotClasses[metric.accent]}`}
                />
                <h3 className="text-sm font-medium text-secondary">
                  {metric.label}
                </h3>
              </div>
              <Badge tone="neutral">Illustrative</Badge>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-3xl font-semibold tracking-tight text-foreground tabular-nums">
                {metric.value}
              </p>
              <p className="mt-2 text-xs font-medium text-accent-blue">
                {metric.delta}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {metric.caption}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Chart + workload breakdown preview */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-col gap-2 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-medium text-foreground">
                Illustrative Spend Trajectory
              </h3>
              <p className="text-xs text-muted">
                Sample baseline vs. optimized curve (non-production placeholder data)
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-accent-violet"
                />
                Baseline
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full bg-accent-blue"
                />
                Target
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <IllustrativeSpendChart data={ILLUSTRATIVE_SERIES} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <h3 className="text-sm font-medium text-foreground">
                Workload Cost Mix
              </h3>
              <p className="text-xs text-muted">Illustrative sample breakdown</p>
            </div>
            <Badge tone="neutral">Illustrative</Badge>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border-subtle">
              {ILLUSTRATIVE_WORKLOADS.map((row) => (
                <li key={row.id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-sm font-medium text-foreground">
                      {row.workload}
                    </span>
                    <span className="shrink-0 whitespace-nowrap font-mono text-xs text-secondary tabular-nums">
                      {row.share}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">{row.status}</p>
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-lg border border-border-subtle bg-elevated/80 p-3 text-xs leading-relaxed text-muted">
              Note: All figures in this preview are illustrative placeholders. Live
              cost modeling and provider pricing comparisons will arrive in the next
              build phases.
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
