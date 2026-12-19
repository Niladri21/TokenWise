"use client";

import { useCallback, useMemo, useState } from "react";
import { OptimizationLineCard } from "@/components/optimization/optimization-line-card";
import { OptimizationSummary } from "@/components/optimization/optimization-summary";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useWorkloadSession } from "@/components/workload/workload-session-provider";
import {
  composePortfolioOptimization,
  type WorkloadLineOptimizationStrategy,
} from "@/lib/optimization/compose-optimization";
import {
  evaluateModelDowngrades,
  type ModelDowngradeEvaluation,
} from "@/lib/optimization/model-downgrade";

export function OptimizationWorkspace() {
  const { isHydrated, analysis, aggregateError, hasUnappliedChanges } =
    useWorkloadSession();

  const [strategiesByLineId, setStrategiesByLineId] = useState<
    Record<string, WorkloadLineOptimizationStrategy>
  >({});
  const [applyCommittedCapacity, setApplyCommittedCapacity] = useState(false);

  const downgradeEvaluationsByLineId = useMemo(() => {
    const map = new Map<string, ModelDowngradeEvaluation>();
    if (!analysis) {
      return map;
    }
    for (const line of analysis.lines) {
      map.set(line.lineId, evaluateModelDowngrades(line));
    }
    return map;
  }, [analysis]);

  const composed = useMemo(() => {
    if (!analysis) {
      return null;
    }
    return composePortfolioOptimization({
      analysis,
      strategiesByLineId,
      applyCommittedCapacity,
    });
  }, [analysis, strategiesByLineId, applyCommittedCapacity]);

  const handleStrategyChange = useCallback(
    (lineId: string, next: WorkloadLineOptimizationStrategy) => {
      setStrategiesByLineId((prev) => ({
        ...prev,
        [lineId]: next,
      }));
    },
    []
  );

  const handleResetScenario = useCallback(() => {
    setStrategiesByLineId({});
    setApplyCommittedCapacity(false);
  }, []);

  if (!isHydrated) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="text-sm text-secondary">
            Loading saved workload session…
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {hasUnappliedChanges && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-xl border border-accent-blue/35 bg-[var(--tw-accent-blue-soft)] px-4 py-3 text-sm text-[#1e4fa3] dark:text-[#93c1fd] sm:flex-row sm:items-center sm:justify-between"
        >
          <p>
            Workload drafts were modified since the last validation. Return to{" "}
            <span className="font-semibold">Workloads</span> to re-validate
            before relying on these figures.
          </p>
          <ButtonLink
            href="/workloads"
            variant="secondary"
            className="w-fit shrink-0"
          >
            Review Workloads
          </ButtonLink>
        </div>
      )}

      {aggregateError && (
        <Card className="border-rose-500/40">
          <CardContent className="space-y-3 pt-5">
            <p
              role="alert"
              className="text-sm font-medium text-rose-600 dark:text-rose-400"
            >
              {aggregateError}
            </p>
            <ButtonLink href="/workloads" variant="secondary">
              Adjust Workloads
            </ButtonLink>
          </CardContent>
        </Card>
      )}

      {!analysis && !aggregateError && (
        <Card>
          <CardContent className="py-10 text-center">
            <h2 className="text-base font-semibold text-foreground">
              No validated workloads to optimize yet
            </h2>
            <p className="mx-auto mt-1.5 max-w-lg text-sm text-secondary">
              Define and validate one or more workloads first to compare model
              downgrades, hypothetical routing splits, and Meterline committed
              capacity.
            </p>
            <div className="mt-5">
              <ButtonLink href="/workloads" variant="primary">
                Analyze a workload
              </ButtonLink>
            </div>
          </CardContent>
        </Card>
      )}

      {composed && (
        <>
          <OptimizationSummary
            composed={composed}
            applyCommittedCapacity={applyCommittedCapacity}
            onToggleCommittedCapacity={setApplyCommittedCapacity}
            onResetScenario={handleResetScenario}
          />

          <section
            aria-labelledby="optimization-lines-heading"
            className="space-y-4"
          >
            <div>
              <h2
                id="optimization-lines-heading"
                className="text-lg font-semibold tracking-tight text-foreground"
              >
                Per-Workload Optimization Controls
              </h2>
              <p className="mt-0.5 text-xs text-secondary">
                Choose one strategy per workload line. All comparisons use
                verified catalogue pricing against your original baseline.
              </p>
            </div>

            <div className="space-y-4">
              {composed.lines.map((composedLine, index) => (
                <OptimizationLineCard
                  key={composedLine.lineId}
                  lineIndex={index}
                  composedLine={composedLine}
                  downgradeEvaluation={
                    downgradeEvaluationsByLineId.get(composedLine.lineId) ??
                    null
                  }
                  strategy={
                    strategiesByLineId[composedLine.lineId] ?? {
                      type: "keep_baseline",
                    }
                  }
                  onStrategyChange={handleStrategyChange}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
