import type {
  WorkloadAnalysisResult,
  WorkloadLineAnalysis,
} from "@/lib/cost-engine/analyze-workloads";
import type { MonthlyWorkloadWarning } from "@/lib/cost-engine/monthly-workload-cost";
import {
  evaluateCommittedCapacity,
  METERLINE_COMMITTED_CAPACITY_DISCOUNT_PERCENT,
  type CommittedCapacityResult,
} from "@/lib/optimization/committed-capacity";
import {
  evaluateModelDowngrades,
  type EvaluatedDowngradeCandidate,
} from "@/lib/optimization/model-downgrade";
import {
  evaluateModelRoutingScenario,
  type EvaluatedModelRoutingScenario,
} from "@/lib/optimization/model-routing";
import type { LLMProvider, ModelCatalogEntry } from "@/types";

const MONTHS_PER_YEAR = 12;
const USD_NORMALIZATION_DECIMALS = 10;

/**
 * Mutually exclusive per-line optimization strategy.
 * Structurally prevents applying both model downgrade and model routing to the
 * same workload line.
 */
export type WorkloadLineOptimizationStrategy =
  | { type: "keep_baseline" }
  | {
      type: "model_downgrade";
      targetModelId: string;
      targetProvider?: LLMProvider;
      sameProviderOnly?: boolean;
    }
  | {
      type: "model_routing";
      secondaryModelId: string;
      secondaryProvider?: LLMProvider;
      routedSharePercent: number;
      sameProviderOnly?: boolean;
    };

export interface PortfolioOptimizationInput {
  analysis: WorkloadAnalysisResult;
  /** Optional per-line strategies keyed by `lineId`. Omitted lines default to `keep_baseline`. */
  strategiesByLineId?: Readonly<
    Record<string, WorkloadLineOptimizationStrategy>
  >;
  /** When true, applies Meterline's flat 20% committed-capacity assumption once after model strategies. */
  applyCommittedCapacity?: boolean;
  /** Optional catalogue override for deterministic testing. */
  catalog?: readonly ModelCatalogEntry[];
}

export type AppliedLineStrategyType =
  | "keep_baseline"
  | "model_downgrade"
  | "model_routing"
  | "excluded";

export interface ComposedWorkloadLineResult {
  lineId: string;
  provider: LLMProvider;
  modelId: string;
  baselineStatus: WorkloadLineAnalysis["status"];
  requestedStrategy: WorkloadLineOptimizationStrategy;
  appliedStrategyType: AppliedLineStrategyType;
  /** Non-null when a requested downgrade/routing strategy was ineligible or failed and fell back to baseline. */
  fallbackReason: string | null;
  baselineKnownMonthlyCost: number | null;
  preCapacityKnownMonthlyCost: number | null;
  finalKnownMonthlyCost: number | null;
  /** `baselineKnownMonthlyCost - preCapacityKnownMonthlyCost` (may be negative for more expensive valid targets). */
  modelLeverMonthlySavings: number;
  downgradeDetails: EvaluatedDowngradeCandidate | null;
  routingDetails: EvaluatedModelRoutingScenario | null;
  warnings: MonthlyWorkloadWarning[];
  assumptions: string[];
}

export interface PortfolioSavingsByLever {
  modelDowngradeMonthlySavings: number;
  modelRoutingMonthlySavings: number;
  committedCapacityMonthlySavings: number;
}

export interface PortfolioOptimizationSummary {
  baselineKnownMonthlySpend: number;
  preCapacityKnownMonthlySpend: number;
  finalKnownMonthlySpend: number;
  savingsByLever: PortfolioSavingsByLever;
  totalMonthlySavings: number;
  totalAnnualizedSavings: number;
  totalSavingsPercent: number | null;
  totalLineCount: number;
  calculatedLineCount: number;
  unpricedLineCount: number;
  errorLineCount: number;
  isPartial: boolean;
}

export interface PortfolioOptimizationResult {
  /** False for baseline-only composition; true whenever any optimization lever is actually applied. */
  isHypotheticalScenario: boolean;
  lines: ComposedWorkloadLineResult[];
  summary: PortfolioOptimizationSummary;
  committedCapacity: CommittedCapacityResult | null;
  warnings: MonthlyWorkloadWarning[];
  assumptions: string[];
}

function normalizeUsd(value: number): number {
  if (value === 0) {
    return 0;
  }
  return Number(value.toFixed(USD_NORMALIZATION_DECIMALS));
}

function assertFiniteNumber(value: number, fieldName: string): void {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${fieldName} must be a finite number`);
  }
}

function deduplicateWarnings(
  warnings: readonly MonthlyWorkloadWarning[]
): MonthlyWorkloadWarning[] {
  const seen = new Set<string>();
  const unique: MonthlyWorkloadWarning[] = [];
  for (const warning of warnings) {
    if (!seen.has(warning.code)) {
      seen.add(warning.code);
      unique.push({ ...warning });
    }
  }
  return unique;
}

function toSafeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.trim();
  }
  return "Unable to evaluate requested optimization strategy.";
}

/**
 * Pure, deterministic sequential portfolio optimization composer.
 *
 * Execution order (prevents double-counting):
 * 1. Aggregate original known baseline spend across `calculated` lines (excluding unpriced/error lines).
 * 2. Evaluate at most ONE mutually exclusive model strategy per line (`keep_baseline`, `model_downgrade`,
 *    or `model_routing`) against the original line baseline.
 * 3. Aggregate post-model-strategy known spend and separate downgrade vs. routing savings.
 * 4. If `applyCommittedCapacity` is true, invoke `evaluateCommittedCapacity()` exactly once against the
 *    post-model-strategy known spend.
 * 5. Compute final known spend, total monthly/annualized savings, and savings percentage vs. original baseline.
 */
export function composePortfolioOptimization({
  analysis,
  strategiesByLineId,
  applyCommittedCapacity = false,
  catalog,
}: PortfolioOptimizationInput): PortfolioOptimizationResult {
  const composedLines: ComposedWorkloadLineResult[] = [];
  const portfolioWarnings: MonthlyWorkloadWarning[] = [];

  let baselineKnownMonthlySpend = 0;
  let preCapacityKnownMonthlySpend = 0;
  let modelDowngradeMonthlySavings = 0;
  let modelRoutingMonthlySavings = 0;

  let calculatedLineCount = 0;
  let unpricedLineCount = 0;
  let errorLineCount = 0;
  let anyModelStrategyApplied = false;

  for (const baselineLine of analysis.lines) {
    const requestedStrategy: WorkloadLineOptimizationStrategy =
      strategiesByLineId?.[baselineLine.lineId] ?? { type: "keep_baseline" };

    if (baselineLine.status !== "calculated") {
      if (baselineLine.status === "unpriced_model") {
        unpricedLineCount += 1;
      } else {
        errorLineCount += 1;
      }

      composedLines.push({
        lineId: baselineLine.lineId,
        provider: baselineLine.provider,
        modelId: baselineLine.modelId,
        baselineStatus: baselineLine.status,
        requestedStrategy,
        appliedStrategyType: "excluded",
        fallbackReason: null,
        baselineKnownMonthlyCost: null,
        preCapacityKnownMonthlyCost: null,
        finalKnownMonthlyCost: null,
        modelLeverMonthlySavings: 0,
        downgradeDetails: null,
        routingDetails: null,
        warnings: [],
        assumptions: [
          baselineLine.status === "unpriced_model"
            ? baselineLine.reason
            : baselineLine.errorMessage,
        ],
      });
      continue;
    }

    calculatedLineCount += 1;
    const baselineCost = normalizeUsd(
      baselineLine.result.costs.totalKnownMonthlyCost
    );
    assertFiniteNumber(baselineCost, "baselineCost");

    baselineKnownMonthlySpend = normalizeUsd(
      baselineKnownMonthlySpend + baselineCost
    );

    const baselineWarnings = deduplicateWarnings(
      baselineLine.result.metadata.warnings
    );

    if (requestedStrategy.type === "keep_baseline") {
      preCapacityKnownMonthlySpend = normalizeUsd(
        preCapacityKnownMonthlySpend + baselineCost
      );
      portfolioWarnings.push(...baselineWarnings);

      composedLines.push({
        lineId: baselineLine.lineId,
        provider: baselineLine.provider,
        modelId: baselineLine.modelId,
        baselineStatus: "calculated",
        requestedStrategy,
        appliedStrategyType: "keep_baseline",
        fallbackReason: null,
        baselineKnownMonthlyCost: baselineCost,
        preCapacityKnownMonthlyCost: baselineCost,
        finalKnownMonthlyCost: baselineCost,
        modelLeverMonthlySavings: 0,
        downgradeDetails: null,
        routingDetails: null,
        warnings: baselineWarnings,
        assumptions: [],
      });
      continue;
    }

    if (requestedStrategy.type === "model_downgrade") {
      const targetProvider =
        requestedStrategy.targetProvider ?? baselineLine.provider;
      const normalizedTargetId = requestedStrategy.targetModelId.trim();

      let appliedCandidate: EvaluatedDowngradeCandidate | null = null;
      let fallbackReason: string | null = null;
      let lineAssumptions: string[] = [];

      if (normalizedTargetId.length === 0) {
        fallbackReason =
          "Requested downgrade target model ID is empty; kept baseline model.";
      } else {
        try {
          const downgradeEval = evaluateModelDowngrades(baselineLine, {
            sameProviderOnly: requestedStrategy.sameProviderOnly ?? true,
            catalog,
          });

          if (downgradeEval.status !== "evaluated") {
            fallbackReason = downgradeEval.reason;
          } else {
            lineAssumptions = [...downgradeEval.assumptions];
            const lowerTargetId = normalizedTargetId.toLowerCase();
            const match = downgradeEval.alternatives.find(
              (candidate) =>
                candidate.model.provider === targetProvider &&
                candidate.model.id.toLowerCase() === lowerTargetId
            );

            if (match) {
              appliedCandidate = match;
            } else {
              const excludedMatch = downgradeEval.excludedCandidates.find(
                (candidate) =>
                  candidate.provider === targetProvider &&
                  candidate.modelId.toLowerCase() === lowerTargetId
              );
              const failedMatch = downgradeEval.failedCandidates.find(
                (candidate) =>
                  candidate.model.provider === targetProvider &&
                  candidate.model.id.toLowerCase() === lowerTargetId
              );

              if (excludedMatch) {
                fallbackReason = `Requested downgrade target ${targetProvider}/${normalizedTargetId} is ineligible: ${excludedMatch.reasons.join(" ")}`;
              } else if (failedMatch) {
                fallbackReason = `Requested downgrade target ${targetProvider}/${normalizedTargetId} failed calculation: ${failedMatch.errorMessage}`;
              } else {
                fallbackReason = `Requested downgrade target ${targetProvider}/${normalizedTargetId} was not found in the verified catalogue; kept baseline model.`;
              }
            }
          }
        } catch (error) {
          fallbackReason = `Downgrade evaluation failed: ${toSafeErrorMessage(error)}`;
        }
      }

      if (appliedCandidate) {
        anyModelStrategyApplied = true;
        const candidateCost = normalizeUsd(
          appliedCandidate.candidateKnownMonthlyCost
        );
        const lineSavings = normalizeUsd(baselineCost - candidateCost);
        const lineWarnings = deduplicateWarnings(
          appliedCandidate.result.metadata.warnings
        );

        preCapacityKnownMonthlySpend = normalizeUsd(
          preCapacityKnownMonthlySpend + candidateCost
        );
        modelDowngradeMonthlySavings = normalizeUsd(
          modelDowngradeMonthlySavings + lineSavings
        );
        portfolioWarnings.push(...lineWarnings);

        composedLines.push({
          lineId: baselineLine.lineId,
          provider: baselineLine.provider,
          modelId: baselineLine.modelId,
          baselineStatus: "calculated",
          requestedStrategy,
          appliedStrategyType: "model_downgrade",
          fallbackReason: null,
          baselineKnownMonthlyCost: baselineCost,
          preCapacityKnownMonthlyCost: candidateCost,
          finalKnownMonthlyCost: candidateCost,
          modelLeverMonthlySavings: lineSavings,
          downgradeDetails: appliedCandidate,
          routingDetails: null,
          warnings: lineWarnings,
          assumptions: lineAssumptions,
        });
      } else {
        preCapacityKnownMonthlySpend = normalizeUsd(
          preCapacityKnownMonthlySpend + baselineCost
        );
        portfolioWarnings.push(...baselineWarnings);

        composedLines.push({
          lineId: baselineLine.lineId,
          provider: baselineLine.provider,
          modelId: baselineLine.modelId,
          baselineStatus: "calculated",
          requestedStrategy,
          appliedStrategyType: "keep_baseline",
          fallbackReason:
            fallbackReason ??
            "Requested downgrade could not be applied; kept baseline model.",
          baselineKnownMonthlyCost: baselineCost,
          preCapacityKnownMonthlyCost: baselineCost,
          finalKnownMonthlyCost: baselineCost,
          modelLeverMonthlySavings: 0,
          downgradeDetails: null,
          routingDetails: null,
          warnings: baselineWarnings,
          assumptions: [],
        });
      }
      continue;
    }

    // Strategy: model_routing
    let appliedRouting: EvaluatedModelRoutingScenario | null = null;
    let routingFallbackReason: string | null = null;

    try {
      const routingEval = evaluateModelRoutingScenario({
        baseline: baselineLine,
        secondaryModelId: requestedStrategy.secondaryModelId,
        secondaryProvider: requestedStrategy.secondaryProvider,
        routedSharePercent: requestedStrategy.routedSharePercent,
        sameProviderOnly: requestedStrategy.sameProviderOnly ?? true,
        catalog,
      });

      if (routingEval.status === "evaluated") {
        appliedRouting = routingEval;
      } else if (routingEval.status === "ineligible_secondary_model") {
        routingFallbackReason = `Requested routing target ${routingEval.secondaryProvider}/${routingEval.secondaryModelId} is ineligible: ${routingEval.reasons.join(" ")}`;
      } else if (routingEval.status === "calculation_error") {
        routingFallbackReason = `Routing scenario calculation failed: ${routingEval.errorMessage}`;
      } else {
        routingFallbackReason = routingEval.reason;
      }
    } catch (error) {
      routingFallbackReason = `Routing scenario evaluation failed: ${toSafeErrorMessage(error)}`;
    }

    if (appliedRouting) {
      anyModelStrategyApplied = true;
      const routedCost = normalizeUsd(appliedRouting.combinedKnownMonthlyCost);
      const lineSavings = normalizeUsd(baselineCost - routedCost);
      const lineWarnings = deduplicateWarnings(
        appliedRouting.warnings.map(({ code, message }) => ({ code, message }))
      );

      preCapacityKnownMonthlySpend = normalizeUsd(
        preCapacityKnownMonthlySpend + routedCost
      );
      modelRoutingMonthlySavings = normalizeUsd(
        modelRoutingMonthlySavings + lineSavings
      );
      portfolioWarnings.push(...lineWarnings);

      composedLines.push({
        lineId: baselineLine.lineId,
        provider: baselineLine.provider,
        modelId: baselineLine.modelId,
        baselineStatus: "calculated",
        requestedStrategy,
        appliedStrategyType: "model_routing",
        fallbackReason: null,
        baselineKnownMonthlyCost: baselineCost,
        preCapacityKnownMonthlyCost: routedCost,
        finalKnownMonthlyCost: routedCost,
        modelLeverMonthlySavings: lineSavings,
        downgradeDetails: null,
        routingDetails: appliedRouting,
        warnings: lineWarnings,
        assumptions: [...appliedRouting.assumptions],
      });
    } else {
      preCapacityKnownMonthlySpend = normalizeUsd(
        preCapacityKnownMonthlySpend + baselineCost
      );
      portfolioWarnings.push(...baselineWarnings);

      composedLines.push({
        lineId: baselineLine.lineId,
        provider: baselineLine.provider,
        modelId: baselineLine.modelId,
        baselineStatus: "calculated",
        requestedStrategy,
        appliedStrategyType: "keep_baseline",
        fallbackReason:
          routingFallbackReason ??
          "Requested routing scenario could not be applied; kept baseline model.",
        baselineKnownMonthlyCost: baselineCost,
        preCapacityKnownMonthlyCost: baselineCost,
        finalKnownMonthlyCost: baselineCost,
        modelLeverMonthlySavings: 0,
        downgradeDetails: null,
        routingDetails: null,
        warnings: baselineWarnings,
        assumptions: [],
      });
    }
  }

  const excludedLineCount = unpricedLineCount + errorLineCount;
  const isPartial = analysis.aggregate.isPartial || excludedLineCount > 0;
  const deduplicatedPortfolioWarnings = deduplicateWarnings(portfolioWarnings);

  // Stage 4: Apply Meterline committed capacity at most ONCE, after model strategies.
  let committedCapacity: CommittedCapacityResult | null = null;
  let finalKnownMonthlySpend = preCapacityKnownMonthlySpend;
  let committedCapacityMonthlySavings = 0;

  if (applyCommittedCapacity) {
    committedCapacity = evaluateCommittedCapacity({
      knownMonthlyListSpend: preCapacityKnownMonthlySpend,
      isPartial,
      calculatedLineCount,
      excludedLineCount,
      warnings: deduplicatedPortfolioWarnings,
    });
    finalKnownMonthlySpend = committedCapacity.estimatedCommittedMonthlySpend;
    committedCapacityMonthlySavings =
      committedCapacity.estimatedMonthlyDiscount;

    const capacityRetentionFactor =
      1 - METERLINE_COMMITTED_CAPACITY_DISCOUNT_PERCENT / 100;
    for (const line of composedLines) {
      if (line.preCapacityKnownMonthlyCost !== null) {
        line.finalKnownMonthlyCost = normalizeUsd(
          line.preCapacityKnownMonthlyCost * capacityRetentionFactor
        );
      }
    }
  }

  const totalMonthlySavings = normalizeUsd(
    baselineKnownMonthlySpend - finalKnownMonthlySpend
  );
  const totalAnnualizedSavings = normalizeUsd(
    totalMonthlySavings * MONTHS_PER_YEAR
  );
  const totalSavingsPercent =
    baselineKnownMonthlySpend > 0
      ? normalizeUsd((totalMonthlySavings / baselineKnownMonthlySpend) * 100)
      : null;

  const isHypotheticalScenario =
    anyModelStrategyApplied || applyCommittedCapacity;

  const assumptions: string[] = [
    "Baseline and candidate costs already incorporate verified prompt caching, batch pricing, long-context tiers, and time-dependent fallbacks from the cost engine; no second caching or batch discount is applied.",
    "Known monthly spend reflects token pricing only and excludes cache-write and hourly cache-storage charges.",
  ];

  if (anyModelStrategyApplied && applyCommittedCapacity) {
    assumptions.push(
      "Sequential optimization order: per-line model strategies (downgrade or routing) are applied first against the original baseline, and Meterline's flat 20% committed-capacity assumption is applied once to the resulting post-model known spend."
    );
  }

  if (committedCapacity) {
    assumptions.push(...committedCapacity.assumptions);
  }

  if (isPartial && !committedCapacity) {
    assumptions.push(
      `Partial portfolio: ${excludedLineCount} unpriced or failed workload ${excludedLineCount === 1 ? "line is" : "lines are"} excluded from known monthly spend and savings.`
    );
  }

  return {
    isHypotheticalScenario,
    lines: composedLines,
    summary: {
      baselineKnownMonthlySpend,
      preCapacityKnownMonthlySpend,
      finalKnownMonthlySpend,
      savingsByLever: {
        modelDowngradeMonthlySavings,
        modelRoutingMonthlySavings,
        committedCapacityMonthlySavings,
      },
      totalMonthlySavings,
      totalAnnualizedSavings,
      totalSavingsPercent,
      totalLineCount: analysis.lines.length,
      calculatedLineCount,
      unpricedLineCount,
      errorLineCount,
      isPartial,
    },
    committedCapacity,
    warnings: deduplicatedPortfolioWarnings,
    assumptions: Array.from(new Set(assumptions)),
  };
}
