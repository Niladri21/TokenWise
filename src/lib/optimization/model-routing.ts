import type { WorkloadLineAnalysis } from "@/lib/cost-engine/analyze-workloads";
import {
  calculateMonthlyWorkloadCost,
  type MonthlyWorkloadCostBreakdown,
  type MonthlyWorkloadCostResult,
  type MonthlyWorkloadTokenBreakdown,
  type MonthlyWorkloadWarningCode,
} from "@/lib/cost-engine/monthly-workload-cost";
import {
  evaluateModelDowngrades,
  type DowngradeCostComparison,
  type DowngradeExclusionReasonCode,
} from "@/lib/optimization/model-downgrade";
import type { LLMProvider, ModelCatalogEntry } from "@/types";

export interface ModelRoutingScenarioInput {
  baseline: WorkloadLineAnalysis;
  /** Explicit API ID of the secondary (routed-to) model. Never silently inferred. */
  secondaryModelId: string;
  /** Optional provider for the secondary model; defaults to `baseline.provider`. */
  secondaryProvider?: LLMProvider;
  /** Explicit percentage of monthly requests routed to the secondary model (0–100). */
  routedSharePercent: number;
  /** Restrict secondary model eligibility to the baseline provider (defaults to `true`). */
  sameProviderOnly?: boolean;
  /** Optional custom catalogue for deterministic testing; defaults to `MODEL_CATALOG`. */
  catalog?: readonly ModelCatalogEntry[];
}

export interface RoutingScenarioWarning {
  source: "primary" | "secondary";
  code: MonthlyWorkloadWarningCode;
  message: string;
}

export interface EvaluatedModelRoutingScenario {
  status: "evaluated";
  isHypotheticalScenario: true;
  scenarioLabel: string;
  lineId: string;
  primaryModel: ModelCatalogEntry;
  secondaryModel: ModelCatalogEntry;
  isSameProvider: boolean;
  requestedRoutedSharePercent: number;
  /** Actual routed percentage after deterministic integer request allocation (`0` when total requests is 0). */
  actualRoutedSharePercent: number;
  totalRequests: number;
  primaryRequests: number;
  secondaryRequests: number;
  baselineKnownMonthlyCost: number;
  primaryKnownMonthlyCost: number;
  secondaryKnownMonthlyCost: number;
  combinedKnownMonthlyCost: number;
  /** `baselineKnownMonthlyCost - combinedKnownMonthlyCost` (positive = savings). */
  monthlySavings: number;
  /** Percentage savings vs. baseline (`null` when baseline cost is 0). */
  savingsPercent: number | null;
  costComparison: DowngradeCostComparison;
  primaryResult: MonthlyWorkloadCostResult;
  secondaryResult: MonthlyWorkloadCostResult;
  warnings: RoutingScenarioWarning[];
  assumptions: string[];
}

export interface IneligibleSecondaryModelResult {
  status: "ineligible_secondary_model";
  lineId: string;
  provider: LLMProvider;
  secondaryProvider: LLMProvider;
  secondaryModelId: string;
  reasonCodes: DowngradeExclusionReasonCode[];
  reasons: string[];
}

export interface SkippedUnpricedRoutingResult {
  status: "skipped_unpriced_baseline";
  lineId: string;
  provider: LLMProvider;
  modelId: string;
  reason: string;
}

export interface SkippedErrorRoutingResult {
  status: "skipped_error_baseline";
  lineId: string;
  provider: LLMProvider;
  modelId: string;
  reason: string;
}

export interface FailedRoutingCalculationResult {
  status: "calculation_error";
  lineId: string;
  primaryModel: ModelCatalogEntry;
  secondaryModel: ModelCatalogEntry;
  errorMessage: string;
}

export type ModelRoutingScenarioResult =
  | EvaluatedModelRoutingScenario
  | IneligibleSecondaryModelResult
  | SkippedUnpricedRoutingResult
  | SkippedErrorRoutingResult
  | FailedRoutingCalculationResult;

function assertValidPercentage(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new RangeError(
      `${fieldName} must be a finite number between 0 and 100`
    );
  }
}

function assertNonNegativeSafeInteger(value: number, fieldName: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative safe integer`);
  }
}

/**
 * Deterministic integer request allocation rule:
 * - `secondaryRequests = Math.floor((totalRequests * routedSharePercent) / 100)`
 *   (with exact short-circuits for `0% -> 0` and `100% -> totalRequests`).
 * - `primaryRequests = totalRequests - secondaryRequests`.
 *
 * Guarantees `primaryRequests + secondaryRequests === totalRequests`,
 * non-negative integer counts, and conservative (never overstated) routed share.
 */
function allocateRoutedRequests(
  totalRequests: number,
  routedSharePercent: number
): { primaryRequests: number; secondaryRequests: number } {
  assertNonNegativeSafeInteger(totalRequests, "requestsPerMonth");
  assertValidPercentage(routedSharePercent, "routedSharePercent");

  if (totalRequests === 0 || routedSharePercent === 0) {
    return { primaryRequests: totalRequests, secondaryRequests: 0 };
  }
  if (routedSharePercent === 100) {
    return { primaryRequests: 0, secondaryRequests: totalRequests };
  }

  if (
    totalRequests > Math.floor(Number.MAX_SAFE_INTEGER / routedSharePercent)
  ) {
    throw new RangeError(
      `routed request allocation exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }

  const secondaryRequests = Math.floor(
    (totalRequests * routedSharePercent) / 100
  );
  const primaryRequests = totalRequests - secondaryRequests;
  return { primaryRequests, secondaryRequests };
}

function assertValidResultNumbers(
  result: MonthlyWorkloadCostResult,
  label: string
): void {
  const tokenEntries = Object.entries(result.tokens) as Array<
    [keyof MonthlyWorkloadTokenBreakdown, number]
  >;
  for (const [key, value] of tokenEntries) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(
        `${label}.tokens.${key} must be a non-negative safe integer`
      );
    }
  }

  const costEntries = Object.entries(result.costs) as Array<
    [keyof MonthlyWorkloadCostBreakdown, number]
  >;
  for (const [key, value] of costEntries) {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(
        `${label}.costs.${key} must be a finite, non-negative number`
      );
    }
  }
}

function classifyCostComparison(
  baselineCost: number,
  scenarioCost: number
): DowngradeCostComparison {
  if (scenarioCost < baselineCost) {
    return "cheaper";
  }
  if (scenarioCost > baselineCost) {
    return "more_expensive";
  }
  return "equal";
}

function toSafeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.trim();
  }
  return "Unable to calculate routing scenario cost.";
}

/**
 * Pure, deterministic evaluator for a hypothetical model routing scenario.
 *
 * - Validates `routedSharePercent` (0–100) and requires an explicit `secondaryModelId`.
 * - Verifies secondary model eligibility via `evaluateModelDowngrades()` (same-provider by default).
 * - Splits monthly requests using deterministic floor allocation (`primary + secondary === total`).
 * - Independently recalculates both allocations via `calculateMonthlyWorkloadCost()`.
 * - Preserves warnings, metadata, and honest hypothetical-scenario disclosures.
 */
export function evaluateModelRoutingScenario({
  baseline,
  secondaryModelId,
  secondaryProvider,
  routedSharePercent,
  sameProviderOnly = true,
  catalog,
}: ModelRoutingScenarioInput): ModelRoutingScenarioResult {
  assertValidPercentage(routedSharePercent, "routedSharePercent");

  const normalizedSecondaryId = secondaryModelId.trim();
  if (normalizedSecondaryId.length === 0) {
    throw new RangeError("secondaryModelId must be a non-empty string");
  }

  if (baseline.status === "unpriced_model") {
    return {
      status: "skipped_unpriced_baseline",
      lineId: baseline.lineId,
      provider: baseline.provider,
      modelId: baseline.modelId,
      reason: `Cannot evaluate routing scenario because baseline model "${baseline.modelId}" has no verified pricing.`,
    };
  }

  if (baseline.status === "calculation_error") {
    return {
      status: "skipped_error_baseline",
      lineId: baseline.lineId,
      provider: baseline.provider,
      modelId: baseline.modelId,
      reason: `Cannot evaluate routing scenario because baseline calculation failed: ${baseline.errorMessage}`,
    };
  }

  assertNonNegativeSafeInteger(
    baseline.workload.requestsPerMonth,
    "baseline.workload.requestsPerMonth"
  );

  const targetProvider = secondaryProvider ?? baseline.provider;

  const downgradeEvaluation = evaluateModelDowngrades(baseline, {
    sameProviderOnly,
    catalog,
  });

  if (downgradeEvaluation.status !== "evaluated") {
    return downgradeEvaluation;
  }

  const normalizedLower = normalizedSecondaryId.toLowerCase();
  const eligibleAlternative = downgradeEvaluation.alternatives.find(
    (candidate) =>
      candidate.model.provider === targetProvider &&
      candidate.model.id.toLowerCase() === normalizedLower
  );

  if (!eligibleAlternative) {
    const excludedMatch = downgradeEvaluation.excludedCandidates.find(
      (candidate) =>
        candidate.provider === targetProvider &&
        candidate.modelId.toLowerCase() === normalizedLower
    );
    if (excludedMatch) {
      return {
        status: "ineligible_secondary_model",
        lineId: baseline.lineId,
        provider: baseline.provider,
        secondaryProvider: targetProvider,
        secondaryModelId: normalizedSecondaryId,
        reasonCodes: excludedMatch.reasonCodes,
        reasons: excludedMatch.reasons,
      };
    }

    const failedMatch = downgradeEvaluation.failedCandidates.find(
      (candidate) =>
        candidate.model.provider === targetProvider &&
        candidate.model.id.toLowerCase() === normalizedLower
    );
    if (failedMatch) {
      return {
        status: "calculation_error",
        lineId: baseline.lineId,
        primaryModel: baseline.model,
        secondaryModel: failedMatch.model,
        errorMessage: failedMatch.errorMessage,
      };
    }

    return {
      status: "ineligible_secondary_model",
      lineId: baseline.lineId,
      provider: baseline.provider,
      secondaryProvider: targetProvider,
      secondaryModelId: normalizedSecondaryId,
      reasonCodes: ["invalid_pricing"],
      reasons: [
        `No verified catalogue model found for ${targetProvider} / "${normalizedSecondaryId}".`,
      ],
    };
  }

  const secondaryModel = eligibleAlternative.model;
  const totalRequests = baseline.workload.requestsPerMonth;
  const { primaryRequests, secondaryRequests } = allocateRoutedRequests(
    totalRequests,
    routedSharePercent
  );

  let primaryResult: MonthlyWorkloadCostResult;
  let secondaryResult: MonthlyWorkloadCostResult;

  try {
    primaryResult = calculateMonthlyWorkloadCost({
      workload: {
        ...baseline.workload,
        requestsPerMonth: primaryRequests,
      },
      pricing: baseline.model.pricing,
    });
    assertValidResultNumbers(primaryResult, "primaryResult");

    secondaryResult = calculateMonthlyWorkloadCost({
      workload: {
        ...baseline.workload,
        requestsPerMonth: secondaryRequests,
      },
      pricing: secondaryModel.pricing,
    });
    assertValidResultNumbers(secondaryResult, "secondaryResult");
  } catch (error) {
    return {
      status: "calculation_error",
      lineId: baseline.lineId,
      primaryModel: baseline.model,
      secondaryModel,
      errorMessage: toSafeErrorMessage(error),
    };
  }

  const primaryKnownMonthlyCost = primaryResult.costs.totalKnownMonthlyCost;
  const secondaryKnownMonthlyCost = secondaryResult.costs.totalKnownMonthlyCost;
  const combinedKnownMonthlyCost =
    primaryKnownMonthlyCost + secondaryKnownMonthlyCost;

  if (!Number.isFinite(combinedKnownMonthlyCost)) {
    return {
      status: "calculation_error",
      lineId: baseline.lineId,
      primaryModel: baseline.model,
      secondaryModel,
      errorMessage: "Combined routing scenario cost is not a finite number.",
    };
  }

  const baselineKnownMonthlyCost = baseline.result.costs.totalKnownMonthlyCost;
  const monthlySavings = baselineKnownMonthlyCost - combinedKnownMonthlyCost;
  const savingsPercent =
    baselineKnownMonthlyCost > 0
      ? (monthlySavings / baselineKnownMonthlyCost) * 100
      : null;

  const actualRoutedSharePercent =
    totalRequests > 0 ? (secondaryRequests / totalRequests) * 100 : 0;

  const warnings: RoutingScenarioWarning[] = [
    ...primaryResult.metadata.warnings.map((warning) => ({
      source: "primary" as const,
      code: warning.code,
      message: warning.message,
    })),
    ...secondaryResult.metadata.warnings.map((warning) => ({
      source: "secondary" as const,
      code: warning.code,
      message: warning.message,
    })),
  ];

  return {
    status: "evaluated",
    isHypotheticalScenario: true,
    scenarioLabel:
      "Hypothetical model routing scenario (not measured production traffic)",
    lineId: baseline.lineId,
    primaryModel: baseline.model,
    secondaryModel,
    isSameProvider: secondaryModel.provider === baseline.model.provider,
    requestedRoutedSharePercent: routedSharePercent,
    actualRoutedSharePercent,
    totalRequests,
    primaryRequests,
    secondaryRequests,
    baselineKnownMonthlyCost,
    primaryKnownMonthlyCost,
    secondaryKnownMonthlyCost,
    combinedKnownMonthlyCost,
    monthlySavings,
    savingsPercent,
    costComparison: classifyCostComparison(
      baselineKnownMonthlyCost,
      combinedKnownMonthlyCost
    ),
    primaryResult,
    secondaryResult,
    warnings,
    assumptions: [
      "Hypothetical routing scenario based on an explicitly supplied routed share, not measured production traffic.",
      "Integer request allocation uses deterministic floor rounding for secondary requests (primary = total - secondary), preserving exact request conservation.",
      "Both allocations preserve original per-request token counts, cacheable prefix share, and batch-eligible share.",
      "Costs reflect known monthly token spend only (excluding cache-write, hourly cache-storage, and router/classifier overhead) and do not guarantee equivalent output quality or realized savings.",
    ],
  };
}
