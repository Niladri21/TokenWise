import type {
  CalculatedWorkloadLine,
  WorkloadLineAnalysis,
} from "@/lib/cost-engine/analyze-workloads";
import {
  calculateMonthlyWorkloadCost,
  type MonthlyWorkloadCostBreakdown,
  type MonthlyWorkloadCostResult,
  type MonthlyWorkloadTokenBreakdown,
} from "@/lib/cost-engine/monthly-workload-cost";
import { MODEL_CATALOG } from "@/lib/model-catalog/catalog";
import {
  findTaskQualityPlacement,
  meetsTaskQualityRequirement,
  type TaskQualityPlacement,
} from "@/lib/model-catalog/task-quality-tiers";
import { modelCatalogEntrySchema } from "@/lib/schemas/model-catalog.schema";
import type { LLMProvider, ModelCatalogEntry, ModelTier } from "@/types";

export type DowngradeCostComparison = "cheaper" | "equal" | "more_expensive";

export type DowngradeExclusionReasonCode =
  | "current_model"
  | "inactive"
  | "different_provider"
  | "unsupported_task"
  | "exceeds_context_window"
  | "unverified_task_quality"
  | "below_quality_requirement"
  | "invalid_pricing";

export interface ModelDowngradeOptions {
  /**
   * Restrict alternatives to the baseline workload's provider.
   * Defaults to `true` to avoid silent cross-provider switches.
   */
  sameProviderOnly?: boolean;
  /**
   * Optional custom catalogue for deterministic testing.
   * Defaults to the verified `MODEL_CATALOG`.
   */
  catalog?: readonly ModelCatalogEntry[];
}

export interface EvaluatedDowngradeCandidate {
  model: ModelCatalogEntry;
  isSameProvider: boolean;
  baselineKnownMonthlyCost: number;
  candidateKnownMonthlyCost: number;
  /** `baselineKnownMonthlyCost - candidateKnownMonthlyCost` (positive = savings). */
  monthlySavings: number;
  /** Percentage savings vs. baseline (`null` when baseline cost is 0). */
  savingsPercent: number | null;
  costComparison: DowngradeCostComparison;
  /** Verified task-specific quality evidence supporting eligibility. */
  qualityEvidence: TaskQualityPlacement;
  eligibilityReasons: string[];
  result: MonthlyWorkloadCostResult;
}

export interface ExcludedDowngradeCandidate {
  modelId: string;
  provider: LLMProvider;
  displayName: string;
  tier: ModelTier;
  reasonCodes: DowngradeExclusionReasonCode[];
  reasons: string[];
}

export interface FailedDowngradeCandidate {
  model: ModelCatalogEntry;
  isSameProvider: boolean;
  errorMessage: string;
}

export interface EvaluatedModelDowngradeResult {
  status: "evaluated";
  lineId: string;
  provider: LLMProvider;
  baselineModel: ModelCatalogEntry;
  baselineKnownMonthlyCost: number;
  sameProviderOnly: boolean;
  /** Eligible candidates strictly cheaper than baseline, ranked lowest cost first. */
  recommendedCandidates: EvaluatedDowngradeCandidate[];
  /** All eligible evaluated candidates (cheaper, equal, more expensive), ranked lowest cost first. */
  alternatives: EvaluatedDowngradeCandidate[];
  excludedCandidates: ExcludedDowngradeCandidate[];
  failedCandidates: FailedDowngradeCandidate[];
  assumptions: string[];
}

export interface SkippedUnpricedDowngradeResult {
  status: "skipped_unpriced_baseline";
  lineId: string;
  provider: LLMProvider;
  modelId: string;
  reason: string;
}

export interface SkippedErrorDowngradeResult {
  status: "skipped_error_baseline";
  lineId: string;
  provider: LLMProvider;
  modelId: string;
  reason: string;
}

export type ModelDowngradeEvaluation =
  | EvaluatedModelDowngradeResult
  | SkippedUnpricedDowngradeResult
  | SkippedErrorDowngradeResult;

function assertValidResultNumbers(result: MonthlyWorkloadCostResult): void {
  const tokenEntries = Object.entries(result.tokens) as Array<
    [keyof MonthlyWorkloadTokenBreakdown, number]
  >;
  for (const [key, value] of tokenEntries) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(
        `Candidate result.tokens.${key} must be a non-negative safe integer`
      );
    }
  }

  const costEntries = Object.entries(result.costs) as Array<
    [keyof MonthlyWorkloadCostBreakdown, number]
  >;
  for (const [key, value] of costEntries) {
    if (!Number.isFinite(value) || value < 0) {
      throw new RangeError(
        `Candidate result.costs.${key} must be a finite, non-negative number`
      );
    }
  }
}

function getSafeRequestTotalTokens(
  inputTokens: number,
  outputTokens: number
): number | null {
  if (
    !Number.isSafeInteger(inputTokens) ||
    inputTokens < 0 ||
    !Number.isSafeInteger(outputTokens) ||
    outputTokens < 0
  ) {
    return null;
  }
  if (inputTokens > Number.MAX_SAFE_INTEGER - outputTokens) {
    return null;
  }
  return inputTokens + outputTokens;
}

function classifyCostComparison(
  baselineCost: number,
  candidateCost: number
): DowngradeCostComparison {
  if (candidateCost < baselineCost) {
    return "cheaper";
  }
  if (candidateCost > baselineCost) {
    return "more_expensive";
  }
  return "equal";
}

function toSafeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.trim();
  }
  return "Unable to evaluate candidate model pricing.";
}

function isSameModel(a: ModelCatalogEntry, b: ModelCatalogEntry): boolean {
  return (
    a.provider === b.provider &&
    a.id.trim().toLowerCase() === b.id.trim().toLowerCase()
  );
}

/**
 * Pure, deterministic, evidence-based model downgrade evaluator for a single
 * analyzed workload line.
 *
 * - Evaluates only active, schema-valid candidates matching task support,
 *   context window fit, verified task-specific quality evidence
 *   (`findTaskQualityPlacement` + `meetsTaskQualityRequirement`), and provider
 *   scope (same-provider by default).
 * - Excludes unverified model × task combinations with `unverified_task_quality`
 *   instead of falling back to commercial tiers or `supportedTasks`.
 * - Re-prices every eligible candidate through `calculateMonthlyWorkloadCost()`.
 * - Explicitly discloses that evidence-based eligibility is not a guarantee of
 *   equivalent real-world performance.
 */
export function evaluateModelDowngrades(
  baseline: WorkloadLineAnalysis,
  options: ModelDowngradeOptions = {}
): ModelDowngradeEvaluation {
  if (baseline.status === "unpriced_model") {
    return {
      status: "skipped_unpriced_baseline",
      lineId: baseline.lineId,
      provider: baseline.provider,
      modelId: baseline.modelId,
      reason: `Cannot evaluate model downgrades because baseline model "${baseline.modelId}" has no verified pricing.`,
    };
  }

  if (baseline.status === "calculation_error") {
    return {
      status: "skipped_error_baseline",
      lineId: baseline.lineId,
      provider: baseline.provider,
      modelId: baseline.modelId,
      reason: `Cannot evaluate model downgrades because baseline calculation failed: ${baseline.errorMessage}`,
    };
  }

  return evaluateCalculatedBaseline(baseline, options);
}

function evaluateCalculatedBaseline(
  baseline: CalculatedWorkloadLine,
  options: ModelDowngradeOptions
): EvaluatedModelDowngradeResult | SkippedErrorDowngradeResult {
  const baselineCost = baseline.result.costs.totalKnownMonthlyCost;
  if (!Number.isFinite(baselineCost) || baselineCost < 0) {
    return {
      status: "skipped_error_baseline",
      lineId: baseline.lineId,
      provider: baseline.provider,
      modelId: baseline.modelId,
      reason:
        "Cannot evaluate model downgrades because baseline known monthly cost is not a finite, non-negative number.",
    };
  }

  const requestTotalTokens = getSafeRequestTotalTokens(
    baseline.workload.inputTokensPerRequest,
    baseline.workload.outputTokensPerRequest
  );
  if (requestTotalTokens === null) {
    return {
      status: "skipped_error_baseline",
      lineId: baseline.lineId,
      provider: baseline.provider,
      modelId: baseline.modelId,
      reason:
        "Cannot evaluate model downgrades because per-request total tokens exceed safe integer bounds.",
    };
  }

  const sameProviderOnly = options.sameProviderOnly ?? true;
  const catalog = options.catalog ?? MODEL_CATALOG;

  const alternatives: EvaluatedDowngradeCandidate[] = [];
  const excludedCandidates: ExcludedDowngradeCandidate[] = [];
  const failedCandidates: FailedDowngradeCandidate[] = [];

  for (const candidate of catalog) {
    const reasonCodes: DowngradeExclusionReasonCode[] = [];
    const reasons: string[] = [];

    if (isSameModel(candidate, baseline.model)) {
      reasonCodes.push("current_model");
      reasons.push("Currently selected baseline model.");
    }

    if (!candidate.isActive) {
      reasonCodes.push("inactive");
      reasons.push("Model is inactive in the catalogue.");
    }

    const isSameProvider = candidate.provider === baseline.model.provider;
    if (sameProviderOnly && !isSameProvider) {
      reasonCodes.push("different_provider");
      reasons.push(
        `Belongs to provider "${candidate.provider}", excluded by same-provider filter.`
      );
    }

    if (!candidate.supportedTasks.includes(baseline.workload.taskType)) {
      reasonCodes.push("unsupported_task");
      reasons.push(
        `Does not list "${baseline.workload.taskType}" in supported tasks.`
      );
    }

    if (requestTotalTokens > candidate.contextWindow) {
      reasonCodes.push("exceeds_context_window");
      reasons.push(
        `Request total (${requestTotalTokens.toLocaleString("en-US")} tokens) exceeds context window (${candidate.contextWindow.toLocaleString("en-US")} tokens).`
      );
    }

    const qualityEvidence = findTaskQualityPlacement(
      candidate.provider,
      candidate.id,
      baseline.workload.taskType
    );

    if (!qualityEvidence) {
      reasonCodes.push("unverified_task_quality");
      reasons.push(
        `No verified task-specific quality evidence for "${baseline.workload.taskType}"; excluded from automatic recommendations.`
      );
    } else if (
      !meetsTaskQualityRequirement(
        qualityEvidence.qualityTier,
        baseline.workload.qualityRequirement
      )
    ) {
      reasonCodes.push("below_quality_requirement");
      reasons.push(
        `Verified "${baseline.workload.taskType}" quality tier "${qualityEvidence.qualityTier}" (${qualityEvidence.evidenceType}) does not satisfy quality requirement "${baseline.workload.qualityRequirement}".`
      );
    }

    const schemaCheck = modelCatalogEntrySchema.safeParse(candidate);
    if (!schemaCheck.success) {
      reasonCodes.push("invalid_pricing");
      reasons.push(
        "Catalogue entry or pricing metadata failed schema validation."
      );
    }

    if (reasonCodes.length > 0 || !qualityEvidence) {
      excludedCandidates.push({
        modelId: candidate.id,
        provider: candidate.provider,
        displayName: candidate.displayName,
        tier: candidate.tier,
        reasonCodes,
        reasons,
      });
      continue;
    }

    try {
      const result = calculateMonthlyWorkloadCost({
        workload: baseline.workload,
        pricing: candidate.pricing,
      });
      assertValidResultNumbers(result);

      const candidateCost = result.costs.totalKnownMonthlyCost;
      const monthlySavings = baselineCost - candidateCost;
      if (!Number.isFinite(monthlySavings)) {
        throw new RangeError("Calculated monthly savings is not finite");
      }

      const savingsPercent =
        baselineCost > 0 ? (monthlySavings / baselineCost) * 100 : null;
      if (savingsPercent !== null && !Number.isFinite(savingsPercent)) {
        throw new RangeError("Calculated savings percentage is not finite");
      }

      const costComparison = classifyCostComparison(
        baselineCost,
        candidateCost
      );

      const eligibilityReasons: string[] = [
        "Active verified catalogue model.",
        isSameProvider
          ? `Same provider (${candidate.provider}).`
          : `Cross-provider alternative (${candidate.provider}).`,
        `Supports task type "${baseline.workload.taskType}".`,
        `Fits per-request total (${requestTotalTokens.toLocaleString("en-US")} <= ${candidate.contextWindow.toLocaleString("en-US")} context window).`,
        `Verified "${baseline.workload.taskType}" quality tier "${qualityEvidence.qualityTier}" (${qualityEvidence.evidenceType}: ${qualityEvidence.evidenceName}, checked ${qualityEvidence.checkedDate}, ${qualityEvidence.sourceUrl}). Evidence-based eligibility is not a guarantee of equivalent real-world performance.`,
      ];

      alternatives.push({
        model: candidate,
        isSameProvider,
        baselineKnownMonthlyCost: baselineCost,
        candidateKnownMonthlyCost: candidateCost,
        monthlySavings,
        savingsPercent,
        costComparison,
        qualityEvidence,
        eligibilityReasons,
        result,
      });
    } catch (error) {
      failedCandidates.push({
        model: candidate,
        isSameProvider,
        errorMessage: toSafeErrorMessage(error),
      });
    }
  }

  alternatives.sort((a, b) => {
    if (a.candidateKnownMonthlyCost !== b.candidateKnownMonthlyCost) {
      return a.candidateKnownMonthlyCost - b.candidateKnownMonthlyCost;
    }
    if (a.isSameProvider !== b.isSameProvider) {
      return a.isSameProvider ? -1 : 1;
    }
    if (a.model.provider !== b.model.provider) {
      return a.model.provider.localeCompare(b.model.provider);
    }
    return a.model.id.localeCompare(b.model.id);
  });

  const recommendedCandidates = alternatives.filter(
    (candidate) => candidate.costComparison === "cheaper"
  );

  return {
    status: "evaluated",
    lineId: baseline.lineId,
    provider: baseline.provider,
    baselineModel: baseline.model,
    baselineKnownMonthlyCost: baselineCost,
    sameProviderOnly,
    recommendedCandidates,
    alternatives,
    excludedCandidates,
    failedCandidates,
    assumptions: [
      "Comparisons use verified known monthly token spend only (cache-write and hourly cache-storage charges excluded).",
      `Original workload volume, cacheable prefix share (${baseline.workload.cacheablePrefixShare}%), and batch-eligible share (${baseline.workload.batchEligibleShare}%) are preserved.`,
      "Candidate eligibility uses verified task-specific quality evidence (not commercial catalogue tiers or supportedTasks alone); unverified model × task pairs are excluded.",
      "Evidence-based eligibility is not a guarantee of equivalent real-world performance; validate on your own prompts before switching production traffic.",
    ],
  };
}
