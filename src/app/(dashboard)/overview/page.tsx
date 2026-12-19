import type { Metadata } from "next";
import {
  OverviewSpendChart,
  type DemoSpendPoint,
} from "@/components/dashboard/overview-spend-chart";
import { ButtonLink } from "@/components/ui/button";
import { Badge, Card, CardContent, CardHeader } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Overview",
};

interface OverviewKpiItem {
  id: string;
  label: string;
  value: string;
  badgeLabel: string;
  badgeTone: "neutral" | "violet" | "mint" | "blue";
  dotClass: string;
  caption: string;
}

const OVERVIEW_KPIS: readonly OverviewKpiItem[] = [
  {
    id: "current-monthly-spend",
    label: "Current Monthly Spend",
    value: "$4,800",
    badgeLabel: "Demo data",
    badgeTone: "violet",
    dotClass: "bg-accent-violet",
    caption: "Illustrative baseline — no workload analyzed yet.",
  },
  {
    id: "optimized-monthly-spend",
    label: "Optimized Monthly Spend",
    value: "$3,120",
    badgeLabel: "Demo data",
    badgeTone: "blue",
    dotClass: "bg-accent-blue",
    caption: "Illustrative target scenario for preview only.",
  },
  {
    id: "potential-monthly-savings",
    label: "Potential Monthly Savings",
    value: "$1,680",
    badgeLabel: "Demo data",
    badgeTone: "mint",
    dotClass: "bg-accent-mint",
    caption: "Illustrative difference — not a calculated estimate.",
  },
  {
    id: "models-available",
    label: "Models Available",
    value: "—",
    badgeLabel: "Not loaded",
    badgeTone: "neutral",
    dotClass: "bg-muted",
    caption: "Verified provider catalogue will populate in the next phase.",
  },
];

const DEMO_SPEND_SERIES: readonly DemoSpendPoint[] = [
  { month: "Jul", current: 3400, optimized: 2350 },
  { month: "Aug", current: 3850, optimized: 2600 },
  { month: "Sep", current: 4100, optimized: 2740 },
  { month: "Oct", current: 4450, optimized: 2920 },
  { month: "Nov", current: 4620, optimized: 3010 },
  { month: "Dec", current: 4800, optimized: 3120 },
];

const OPTIMIZATION_EXAMPLES = [
  {
    id: "model-downgrade",
    title: "Model downgrade",
    dotClass: "bg-accent-violet",
    description:
      "Route routine classification, extraction, or summarization workloads from flagship models to capable mid-tier or budget tiers.",
  },
  {
    id: "prompt-caching",
    title: "Prompt caching",
    dotClass: "bg-accent-mint",
    description:
      "Reuse repeated system instructions and shared context prefixes where providers publish discounted cached-input read rates.",
  },
  {
    id: "batch-processing",
    title: "Batch processing",
    dotClass: "bg-accent-blue",
    description:
      "Shift latency-tolerant offline jobs to asynchronous batch APIs when a provider documents lower batch input and output pricing.",
  },
] as const;

export default function OverviewPage() {
  return (
    <div className="space-y-8">
      {/* A. Welcome Header */}
      <section
        aria-labelledby="overview-heading"
        className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <h1
            id="overview-heading"
            className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Overview
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-secondary sm:text-base">
            Understand your AI spending and discover opportunities to optimize
            costs.
          </p>
        </div>

        <ButtonLink
          href="/workloads"
          variant="primary"
          size="md"
          className="w-full sm:w-auto"
        >
          Analyze a workload
        </ButtonLink>
      </section>

      {/* B. KPI Cards */}
      <section aria-label="Spending summary metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {OVERVIEW_KPIS.map((kpi) => (
            <Card key={kpi.id}>
              <CardHeader className="pb-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${kpi.dotClass}`}
                  />
                  <h2 className="text-sm font-medium leading-snug text-secondary">
                    {kpi.label}
                  </h2>
                </div>
                <Badge tone={kpi.badgeTone} className="shrink-0 whitespace-nowrap">
                  {kpi.badgeLabel}
                </Badge>
              </CardHeader>
              <CardContent>
                <p className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {kpi.value}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  {kpi.caption}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* C. Spending Overview Chart & D. Cost Optimization Opportunities */}
      <section
        aria-label="Spending chart and optimization examples"
        className="grid grid-cols-1 gap-6 xl:grid-cols-3"
      >
        <Card className="xl:col-span-2">
          <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  Spending Overview
                </h2>
                <Badge tone="neutral">Demo data</Badge>
              </div>
              <p className="mt-1 text-xs text-muted">
                Illustrative monthly spend vs. optimized spend preview. Values
                are sample placeholders.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-4 text-xs text-secondary">
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-sm bg-accent-violet"
                />
                Current
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-sm bg-accent-mint"
                />
                Optimized
              </span>
            </div>
          </CardHeader>
          <CardContent>
            <OverviewSpendChart data={DEMO_SPEND_SERIES} />
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <div>
              <h2 className="text-base font-semibold text-foreground">
                Cost Optimization Opportunities
              </h2>
              <p className="mt-1 text-xs text-muted">
                Common levers evaluated once workloads are analyzed.
              </p>
            </div>
            <Badge tone="blue" className="shrink-0">
              Examples
            </Badge>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-4">
            <ul className="divide-y divide-border-subtle">
              {OPTIMIZATION_EXAMPLES.map((item) => (
                <li key={item.id} className="py-3.5 first:pt-1 last:pb-0">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
                    />
                    <h3 className="text-sm font-medium text-foreground">
                      {item.title}
                    </h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                    {item.description}
                  </p>
                </li>
              ))}
            </ul>

            <p className="rounded-xl border border-border-subtle bg-elevated px-3.5 py-2.5 text-xs leading-relaxed text-muted">
              Example categories only—not detected recommendations or savings
              claims for your workloads.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* E. Recent Activity / Getting Started */}
      <section aria-labelledby="recent-activity-heading">
        <Card>
          <CardHeader>
            <div>
              <h2
                id="recent-activity-heading"
                className="text-base font-semibold text-foreground"
              >
                Recent Activity
              </h2>
              <p className="mt-1 text-xs text-muted">
                History of your workload cost analyses and optimization runs.
              </p>
            </div>
            <Badge tone="neutral" className="shrink-0 whitespace-nowrap">
              No analyses yet
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-border-default bg-elevated/60 p-6 sm:flex-row sm:items-center">
              <div className="max-w-xl">
                <h3 className="text-sm font-semibold text-foreground">
                  Ready to analyze your first workload
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-secondary">
                  Completed workload analyses will appear here with provider
                  comparisons and transparent pricing assumptions. Start by
                  entering your monthly LLM usage.
                </p>
              </div>
              <ButtonLink
                href="/workloads"
                variant="secondary"
                size="md"
                className="w-full shrink-0 sm:w-auto"
              >
                Start your first analysis
              </ButtonLink>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
