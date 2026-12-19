import { Badge, Card, CardContent } from "@/components/ui/card";
import { formatTokenCount, formatUsd } from "@/components/workload/formatters";
import type { WorkloadAnalysisAggregate } from "@/lib/cost-engine/analyze-workloads";

export interface WorkloadCostSummaryProps {
  aggregate: WorkloadAnalysisAggregate;
}

export function WorkloadCostSummary({ aggregate }: WorkloadCostSummaryProps) {
  const hasCalculatedLines = aggregate.calculatedLineCount > 0;
  const incompleteCount =
    aggregate.unpricedLineCount + aggregate.errorLineCount;

  const statusTone = !hasCalculatedLines
    ? "amber"
    : aggregate.isPartial
      ? "amber"
      : "mint";

  const statusLabel = !hasCalculatedLines
    ? "No known spend calculated"
    : aggregate.isPartial
      ? "Partial results"
      : "All workloads priced";

  return (
    <section aria-labelledby="known-monthly-spend-heading" className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="known-monthly-spend-heading"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Known Monthly Spend
          </h2>
          <p className="mt-0.5 text-xs text-secondary">
            Deterministic token-spend estimate based on verified provider rates.
            Excludes cache-write and hourly cache-storage charges.
          </p>
        </div>

        <Badge tone={statusTone} className="w-fit shrink-0 whitespace-nowrap">
          {statusLabel}
        </Badge>
      </div>

      {aggregate.isPartial && (
        <div
          role="alert"
          className="rounded-xl border border-accent-amber/35 bg-[var(--tw-accent-amber-soft)] px-4 py-3 text-sm text-[#8a4b00] dark:text-[#fcd34d]"
        >
          {hasCalculatedLines ? (
            <p>
              <span className="font-semibold">Partial known spend:</span>{" "}
              Figures below include only the {aggregate.calculatedLineCount}{" "}
              calculated{" "}
              {aggregate.calculatedLineCount === 1 ? "workload" : "workloads"}.{" "}
              {incompleteCount}{" "}
              {incompleteCount === 1 ? "workload" : "workloads"} (
              {aggregate.unpricedLineCount} unpriced, {aggregate.errorLineCount}{" "}
              {aggregate.errorLineCount === 1 ? "error" : "errors"}) could not
              be priced and{" "}
              {incompleteCount === 1 ? "is" : "are"} excluded.
            </p>
          ) : (
            <p>
              <span className="font-semibold">
                No known monthly spend could be calculated:
              </span>{" "}
              None of the {aggregate.totalLineCount} submitted{" "}
              {aggregate.totalLineCount === 1 ? "workload" : "workloads"} could
              be priced ({aggregate.unpricedLineCount} unpriced,{" "}
              {aggregate.errorLineCount}{" "}
              {aggregate.errorLineCount === 1 ? "error" : "errors"}). Review the
              per-line breakdown below for details.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-secondary">
              {aggregate.isPartial
                ? "Known Monthly Spend (Partial)"
                : "Known Monthly Spend"}
            </p>
            <p
              data-testid="summary-known-monthly-spend"
              className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {formatUsd(aggregate.totalKnownMonthlySpend)}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              {formatTokenCount(aggregate.tokens.monthlyTotalTokens)} total
              tokens / mo
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-secondary">
              Known Monthly Input Cost
            </p>
            <p
              data-testid="summary-known-input-cost"
              className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {formatUsd(aggregate.totalKnownMonthlyInputCost)}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              {formatTokenCount(aggregate.tokens.monthlyInputTokens)} input
              tokens / mo
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-secondary">
              Known Monthly Output Cost
            </p>
            <p
              data-testid="summary-known-output-cost"
              className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {formatUsd(aggregate.totalKnownMonthlyOutputCost)}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              {formatTokenCount(aggregate.tokens.monthlyOutputTokens)} output
              tokens / mo
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-secondary">
              Workload Coverage
            </p>
            <p
              data-testid="summary-workload-coverage"
              className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {aggregate.calculatedLineCount} / {aggregate.totalLineCount}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              {aggregate.calculatedLineCount} calculated ·{" "}
              {aggregate.unpricedLineCount} unpriced ·{" "}
              {aggregate.errorLineCount}{" "}
              {aggregate.errorLineCount === 1 ? "error" : "errors"}
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
