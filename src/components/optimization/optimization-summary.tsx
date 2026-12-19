import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import {
  formatSavingsPercent,
  formatSignedUsd,
  formatUsd,
} from "@/components/workload/formatters";
import type { PortfolioOptimizationResult } from "@/lib/optimization/compose-optimization";

export interface OptimizationSummaryProps {
  composed: PortfolioOptimizationResult;
  applyCommittedCapacity: boolean;
  onToggleCommittedCapacity: (enabled: boolean) => void;
  onResetScenario: () => void;
}

export function OptimizationSummary({
  composed,
  applyCommittedCapacity,
  onToggleCommittedCapacity,
  onResetScenario,
}: OptimizationSummaryProps) {
  const { summary, isHypotheticalScenario } = composed;
  const isCostIncrease = summary.totalMonthlySavings < 0;
  const excludedCount = summary.unpricedLineCount + summary.errorLineCount;

  return (
    <section aria-labelledby="optimization-summary-heading" className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="optimization-summary-heading"
              className="text-lg font-semibold tracking-tight text-foreground"
            >
              Portfolio Optimization Summary
            </h2>
            <Badge tone={isHypotheticalScenario ? "violet" : "neutral"}>
              {isHypotheticalScenario
                ? "Hypothetical scenario"
                : "Baseline only"}
            </Badge>
            {summary.isPartial && <Badge tone="amber">Partial results</Badge>}
          </div>
          <p className="mt-0.5 text-xs text-secondary">
            Sequential calculation against verified known monthly token spend.
            Caching and batch rates already included in baseline are never
            double-counted.
          </p>
        </div>

        {isHypotheticalScenario && (
          <Button
            type="button"
            variant="secondary"
            onClick={onResetScenario}
            className="w-full shrink-0 sm:w-auto"
          >
            Reset scenario
          </Button>
        )}
      </div>

      {summary.isPartial && (
        <div
          role="alert"
          className="rounded-xl border border-accent-amber/35 bg-[var(--tw-accent-amber-soft)] px-4 py-3 text-sm text-[#8a4b00] dark:text-[#fcd34d]"
        >
          <p>
            <span className="font-semibold">Partial known spend:</span> Figures
            reflect only the {summary.calculatedLineCount} priced{" "}
            {summary.calculatedLineCount === 1 ? "workload" : "workloads"}.{" "}
            {excludedCount} excluded{" "}
            {excludedCount === 1 ? "workload" : "workloads"} (
            {summary.unpricedLineCount} unpriced, {summary.errorLineCount}{" "}
            {summary.errorLineCount === 1 ? "error" : "errors"}) cannot be
            optimized and {excludedCount === 1 ? "is" : "are"} omitted from
            savings.
          </p>
        </div>
      )}

      {/* Main KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-secondary">
              {summary.isPartial
                ? "Baseline Known Spend (Partial)"
                : "Baseline Known Monthly Spend"}
            </p>
            <p
              data-testid="opt-baseline-spend"
              className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {formatUsd(summary.baselineKnownMonthlySpend)}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              {summary.calculatedLineCount} / {summary.totalLineCount} workloads
              priced
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-secondary">
              {summary.isPartial
                ? "Optimized Known Spend (Partial)"
                : "Optimized Known Monthly Spend"}
            </p>
            <p
              data-testid="opt-final-spend"
              className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums"
            >
              {formatUsd(summary.finalKnownMonthlySpend)}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              Pre-capacity: {formatUsd(summary.preCapacityKnownMonthlySpend)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-secondary">
              {isCostIncrease ? "Monthly Cost Increase" : "Monthly Savings"}
            </p>
            <p
              data-testid="opt-monthly-savings"
              className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                isCostIncrease
                  ? "text-rose-600 dark:text-rose-400"
                  : summary.totalMonthlySavings > 0
                    ? "text-[#167d68] dark:text-[#6ee7cf]"
                    : "text-foreground"
              }`}
            >
              {formatSignedUsd(summary.totalMonthlySavings)}
            </p>
            <p
              data-testid="opt-savings-percent"
              className="mt-1.5 text-xs text-muted"
            >
              {formatSavingsPercent(summary.totalSavingsPercent)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-5">
            <p className="text-xs font-medium text-secondary">
              {isCostIncrease
                ? "Annualized Cost Increase"
                : "Annualized Savings"}
            </p>
            <p
              data-testid="opt-annualized-savings"
              className={`mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                isCostIncrease
                  ? "text-rose-600 dark:text-rose-400"
                  : summary.totalAnnualizedSavings > 0
                    ? "text-[#167d68] dark:text-[#6ee7cf]"
                    : "text-foreground"
              }`}
            >
              {formatSignedUsd(summary.totalAnnualizedSavings)}
            </p>
            <p className="mt-1.5 text-xs text-muted">
              12-month hypothetical projection
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Savings by Lever + Meterline Committed Capacity Opt-in */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardContent className="pt-5">
            <h3 className="text-sm font-semibold text-foreground">
              Savings by Optimization Lever
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Each lever is calculated sequentially without double-counting.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border-subtle bg-elevated/60 px-3.5 py-2.5">
                <p className="text-xs text-secondary">Model downgrade</p>
                <p
                  data-testid="lever-downgrade-savings"
                  className="mt-1 font-mono text-sm font-semibold text-foreground tabular-nums"
                >
                  {formatSignedUsd(
                    summary.savingsByLever.modelDowngradeMonthlySavings
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-elevated/60 px-3.5 py-2.5">
                <p className="text-xs text-secondary">Model routing</p>
                <p
                  data-testid="lever-routing-savings"
                  className="mt-1 font-mono text-sm font-semibold text-foreground tabular-nums"
                >
                  {formatSignedUsd(
                    summary.savingsByLever.modelRoutingMonthlySavings
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-elevated/60 px-3.5 py-2.5">
                <p className="text-xs text-secondary">Committed capacity</p>
                <p
                  data-testid="lever-capacity-savings"
                  className="mt-1 font-mono text-sm font-semibold text-foreground tabular-nums"
                >
                  {formatSignedUsd(
                    summary.savingsByLever.committedCapacityMonthlySavings
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardContent className="pt-5">
            <label
              htmlFor="meterline-committed-capacity-toggle"
              className="flex cursor-pointer items-start gap-3"
            >
              <input
                id="meterline-committed-capacity-toggle"
                type="checkbox"
                checked={applyCommittedCapacity}
                onChange={(event) =>
                  onToggleCommittedCapacity(event.target.checked)
                }
                className="mt-1 h-4 w-4 rounded border-border-default accent-accent-violet focus:ring-2 focus:ring-accent-violet/60"
              />
              <div className="space-y-1">
                <span className="block text-sm font-semibold text-foreground">
                  Meterline Committed Capacity — flat 20% assignment assumption,
                  hypothetical, applied once after model strategies.
                </span>
                <span className="block text-xs leading-relaxed text-secondary">
                  {applyCommittedCapacity && composed.committedCapacity
                    ? `Active on ${formatUsd(composed.committedCapacity.knownMonthlyListSpend)} post-model spend (est. ${formatUsd(composed.committedCapacity.estimatedMonthlyDiscount)} / mo). Not commercially contracted pricing.`
                    : "Opt in to estimate a flat 20% reduction on post-model known spend. Not commercially contracted pricing."}
                </span>
              </div>
            </label>
          </CardContent>
        </Card>
      </div>

      {/* Assumptions & Portfolio Warnings */}
      {composed.warnings.length > 0 && (
        <div
          role="note"
          aria-label="Portfolio optimization warnings"
          className="space-y-1.5 rounded-xl border border-accent-amber/35 bg-[var(--tw-accent-amber-soft)] px-4 py-3 text-xs text-[#7c4300] dark:text-[#fde68a]"
        >
          <p className="font-semibold uppercase tracking-wide text-[#8a4b00] dark:text-[#fcd34d]">
            Active pricing warnings ({composed.warnings.length})
          </p>
          <ul className="space-y-1">
            {composed.warnings.map((warning) => (
              <li key={warning.code}>
                <span className="font-mono font-medium">[{warning.code}]</span>{" "}
                {warning.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
