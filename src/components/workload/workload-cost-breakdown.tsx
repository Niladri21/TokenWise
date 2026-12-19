import { Badge, Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  formatProviderLabel,
  formatTokenCount,
  formatUsd,
} from "@/components/workload/formatters";
import type { WorkloadLineAnalysis } from "@/lib/cost-engine/analyze-workloads";

export interface WorkloadCostBreakdownProps {
  lines: readonly WorkloadLineAnalysis[];
}

export function WorkloadCostBreakdown({ lines }: WorkloadCostBreakdownProps) {
  return (
    <section aria-labelledby="workload-breakdown-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2
            id="workload-breakdown-heading"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Per-Workload Cost Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-secondary">
            Token allocations, cost buckets, applied pricing rules, and warnings
            for each submitted workload line.
          </p>
        </div>

        <Badge tone="blue" className="shrink-0 whitespace-nowrap">
          {lines.length} {lines.length === 1 ? "line" : "lines"}
        </Badge>
      </div>

      <div className="space-y-4">
        {lines.map((line, index) => {
          const lineLabel = `LINE ${String(index + 1).padStart(2, "0")}`;
          const providerLabel = formatProviderLabel(line.provider);

          if (line.status === "unpriced_model") {
            return (
              <Card
                key={line.lineId}
                data-testid={`analysis-line-${index}`}
                className="border-accent-amber/35"
              >
                <CardHeader className="flex-wrap">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-accent-violet">
                        {lineLabel}
                      </span>
                      <span className="text-xs text-muted">
                        {providerLabel}
                      </span>
                    </div>
                    <h3 className="break-all font-mono text-sm font-semibold text-foreground">
                      {line.modelId}
                    </h3>
                  </div>

                  <Badge tone="amber" className="shrink-0 whitespace-nowrap">
                    Unpriced model
                  </Badge>
                </CardHeader>

                <CardContent className="space-y-2">
                  <p className="text-sm text-secondary">{line.reason}</p>
                  <p className="text-xs text-muted">
                    Excluded from known monthly spend. No fallback or estimated
                    pricing was applied.
                  </p>
                </CardContent>
              </Card>
            );
          }

          if (line.status === "calculation_error") {
            return (
              <Card
                key={line.lineId}
                data-testid={`analysis-line-${index}`}
                className="border-rose-500/40"
              >
                <CardHeader className="flex-wrap">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-accent-violet">
                        {lineLabel}
                      </span>
                      <span className="text-xs text-muted">
                        {providerLabel} · {line.model.displayName}
                      </span>
                    </div>
                    <h3 className="break-all font-mono text-sm font-semibold text-foreground">
                      {line.modelId}
                    </h3>
                  </div>

                  <Badge tone="amber" className="shrink-0 whitespace-nowrap">
                    Calculation error
                  </Badge>
                </CardHeader>

                <CardContent className="space-y-2">
                  <p
                    role="alert"
                    className="text-sm font-medium text-rose-600 dark:text-rose-400"
                  >
                    {line.errorMessage}
                  </p>
                  <p className="text-xs text-muted">
                    This workload line could not be calculated and is excluded
                    from known monthly spend.
                  </p>
                </CardContent>
              </Card>
            );
          }

          const { tokens, costs, metadata } = line.result;
          const buckets = [
            {
              label: "Sync uncached input",
              tokens: tokens.syncUncachedInputTokens,
              cost: costs.syncUncachedInputCost,
            },
            {
              label: "Sync cached input",
              tokens: tokens.syncCachedInputTokens,
              cost: costs.syncCachedInputCost,
            },
            {
              label: "Batch uncached input",
              tokens: tokens.batchUncachedInputTokens,
              cost: costs.batchUncachedInputCost,
            },
            {
              label: "Batch cached input",
              tokens: tokens.batchCachedInputTokens,
              cost: costs.batchCachedInputCost,
            },
            {
              label: "Sync output",
              tokens: tokens.syncOutputTokens,
              cost: costs.syncOutputCost,
            },
            {
              label: "Batch output",
              tokens: tokens.batchOutputTokens,
              cost: costs.batchOutputCost,
            },
          ];

          return (
            <Card key={line.lineId} data-testid={`analysis-line-${index}`}>
              <CardHeader className="flex-wrap border-b border-border-subtle pb-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-accent-violet">
                      {lineLabel}
                    </span>
                    <span className="text-xs text-muted">{providerLabel}</span>
                    <Badge tone="mint" className="whitespace-nowrap">
                      Calculated
                    </Badge>
                  </div>
                  <h3 className="text-base font-semibold text-foreground">
                    {line.model.displayName}{" "}
                    <span className="font-mono text-xs font-normal text-muted">
                      ({line.modelId})
                    </span>
                  </h3>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-xs text-muted">Known monthly spend</p>
                  <p
                    data-testid={`analysis-line-cost-${index}`}
                    className="font-mono text-xl font-semibold text-foreground tabular-nums"
                  >
                    {formatUsd(costs.totalKnownMonthlyCost)}
                  </p>
                  <p className="font-mono text-xs text-secondary tabular-nums">
                    In: {formatUsd(costs.totalInputCost)} · Out:{" "}
                    {formatUsd(costs.totalOutputCost)}
                  </p>
                </div>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                {/* Metadata & applied pricing rules */}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={metadata.isLongContextTriggered ? "violet" : "neutral"}>
                    {metadata.isLongContextTriggered
                      ? `Long-context tier (> ${formatTokenCount(metadata.longContextThresholdInputTokens ?? 0)} input tokens)`
                      : "Standard context tier"}
                  </Badge>
                  {metadata.cachingApplied && (
                    <Badge tone="mint">Prompt caching applied</Badge>
                  )}
                  {metadata.batchApplied && (
                    <Badge tone="blue">Batch pricing applied</Badge>
                  )}
                  {metadata.batchCachingStacked && (
                    <Badge tone="violet">Batch + caching stacked</Badge>
                  )}
                  {metadata.timeDependentApplied && (
                    <Badge tone="blue">Time-dependent pricing applied</Badge>
                  )}
                </div>

                {/* Exact cost & token buckets */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {buckets.map((bucket) => (
                    <div
                      key={bucket.label}
                      className="rounded-xl border border-border-subtle bg-elevated/60 px-3.5 py-2.5"
                    >
                      <p className="text-xs text-secondary">{bucket.label}</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-foreground tabular-nums">
                        {formatUsd(bucket.cost)}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-muted tabular-nums">
                        {formatTokenCount(bucket.tokens)} tokens
                      </p>
                    </div>
                  ))}
                </div>

                {/* Volume summary */}
                <p className="text-xs text-muted">
                  Monthly volume:{" "}
                  <span className="font-mono text-secondary tabular-nums">
                    {formatTokenCount(tokens.monthlyInputTokens)}
                  </span>{" "}
                  input +{" "}
                  <span className="font-mono text-secondary tabular-nums">
                    {formatTokenCount(tokens.monthlyOutputTokens)}
                  </span>{" "}
                  output ={" "}
                  <span className="font-mono text-secondary tabular-nums">
                    {formatTokenCount(tokens.monthlyTotalTokens)}
                  </span>{" "}
                  total tokens.
                </p>

                {/* Calculator warnings (always preserved and visible) */}
                {metadata.warnings.length > 0 && (
                  <div
                    role="note"
                    aria-label="Pricing warnings"
                    className="space-y-2 rounded-xl border border-accent-amber/35 bg-[var(--tw-accent-amber-soft)] px-4 py-3"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#8a4b00] dark:text-[#fcd34d]">
                      Pricing warnings ({metadata.warnings.length})
                    </p>
                    <ul className="space-y-1.5 text-xs leading-relaxed text-[#7c4300] dark:text-[#fde68a]">
                      {metadata.warnings.map((warning) => (
                        <li key={warning.code}>
                          <span className="font-mono font-medium">
                            [{warning.code}]
                          </span>{" "}
                          {warning.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
