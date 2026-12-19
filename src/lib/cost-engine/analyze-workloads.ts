import {
  calculateMonthlyWorkloadCost,
  type MonthlyWorkloadCostBreakdown,
  type MonthlyWorkloadCostResult,
  type MonthlyWorkloadTokenBreakdown,
} from "@/lib/cost-engine/monthly-workload-cost";
import { findModelByProviderAndId } from "@/lib/model-catalog/catalog";
import type { ValidatedWorkloadLine } from "@/lib/schemas/workload.schema";
import type { LLMProvider, ModelCatalogEntry } from "@/types";

export interface CalculatedWorkloadLine {
  status: "calculated";
  lineId: string;
  provider: LLMProvider;
  modelId: string;
  workload: ValidatedWorkloadLine;
  model: ModelCatalogEntry;
  result: MonthlyWorkloadCostResult;
}

export interface UnpricedWorkloadLine {
  status: "unpriced_model";
  lineId: string;
  provider: LLMProvider;
  modelId: string;
  workload: ValidatedWorkloadLine;
  reason: string;
}

export interface CalculationErrorWorkloadLine {
  status: "calculation_error";
  lineId: string;
  provider: LLMProvider;
  modelId: string;
  workload: ValidatedWorkloadLine;
  model: ModelCatalogEntry;
  errorMessage: string;
}

export type WorkloadLineAnalysis =
  | CalculatedWorkloadLine
  | UnpricedWorkloadLine
  | CalculationErrorWorkloadLine;

export interface WorkloadAnalysisAggregate {
  /** Sum of known monthly spend across successfully calculated lines (USD, unrounded). */
  totalKnownMonthlySpend: number;
  /** Sum of known monthly input cost across successfully calculated lines (USD, unrounded). */
  totalKnownMonthlyInputCost: number;
  /** Sum of known monthly output cost across successfully calculated lines (USD, unrounded). */
  totalKnownMonthlyOutputCost: number;
  /** Aggregated token volumes preserving `MonthlyWorkloadTokenBreakdown` buckets. */
  tokens: MonthlyWorkloadTokenBreakdown;
  /** Aggregated cost buckets preserving `MonthlyWorkloadCostBreakdown` definitions. */
  costs: MonthlyWorkloadCostBreakdown;
  totalLineCount: number;
  calculatedLineCount: number;
  unpricedLineCount: number;
  errorLineCount: number;
  /** True whenever at least one submitted line is unpriced or encountered a calculation error. */
  isPartial: boolean;
}

export interface WorkloadAnalysisResult {
  lines: WorkloadLineAnalysis[];
  aggregate: WorkloadAnalysisAggregate;
}

function createZeroTokenBreakdown(): MonthlyWorkloadTokenBreakdown {
  return {
    monthlyInputTokens: 0,
    monthlyOutputTokens: 0,
    monthlyTotalTokens: 0,
    syncUncachedInputTokens: 0,
    syncCachedInputTokens: 0,
    batchUncachedInputTokens: 0,
    batchCachedInputTokens: 0,
    syncOutputTokens: 0,
    batchOutputTokens: 0,
  };
}

function createZeroCostBreakdown(): MonthlyWorkloadCostBreakdown {
  return {
    syncUncachedInputCost: 0,
    syncCachedInputCost: 0,
    batchUncachedInputCost: 0,
    batchCachedInputCost: 0,
    syncOutputCost: 0,
    batchOutputCost: 0,
    totalInputCost: 0,
    totalOutputCost: 0,
    totalKnownMonthlyCost: 0,
  };
}

function assertNonNegativeSafeInteger(value: number, fieldName: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative safe integer`);
  }
}

function assertNonNegativeFiniteNumber(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a finite, non-negative number`);
  }
}

function addSafeNonNegativeIntegers(
  a: number,
  b: number,
  fieldName: string
): number {
  assertNonNegativeSafeInteger(a, fieldName);
  assertNonNegativeSafeInteger(b, fieldName);

  if (a > Number.MAX_SAFE_INTEGER - b) {
    throw new RangeError(
      `Aggregated ${fieldName} exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }

  return a + b;
}

function addFiniteNonNegativeNumbers(
  a: number,
  b: number,
  fieldName: string
): number {
  assertNonNegativeFiniteNumber(a, fieldName);
  assertNonNegativeFiniteNumber(b, fieldName);

  const sum = a + b;
  if (!Number.isFinite(sum) || sum < 0) {
    throw new RangeError(`Aggregated ${fieldName} is not a finite number`);
  }

  return sum;
}

function validateLineResultNumbers(result: MonthlyWorkloadCostResult): void {
  const tokenEntries = Object.entries(result.tokens) as Array<
    [keyof MonthlyWorkloadTokenBreakdown, number]
  >;
  for (const [key, value] of tokenEntries) {
    assertNonNegativeSafeInteger(value, `result.tokens.${key}`);
  }

  const costEntries = Object.entries(result.costs) as Array<
    [keyof MonthlyWorkloadCostBreakdown, number]
  >;
  for (const [key, value] of costEntries) {
    assertNonNegativeFiniteNumber(value, `result.costs.${key}`);
  }
}

function toSafeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.trim();
  }
  return "Unable to calculate monthly cost for this workload line.";
}

/**
 * Pure, synchronous orchestration engine that analyzes an array of validated
 * workload lines against the verified model catalogue using
 * `calculateMonthlyWorkloadCost`.
 *
 * - Resolves each line independently; a missing model or error on one line
 *   never blocks analysis of other lines.
 * - Aggregates only successfully calculated lines and marks `isPartial: true`
 *   whenever any line is unpriced or encounters a calculation error.
 * - Guards all aggregate token and cost sums against unsafe integers or
 *   non-finite values rather than silently zeroing invalid results.
 */
export function analyzeWorkloads(
  lines: readonly ValidatedWorkloadLine[]
): WorkloadAnalysisResult {
  const analyzedLines: WorkloadLineAnalysis[] = [];
  const aggregateTokens = createZeroTokenBreakdown();
  const aggregateCosts = createZeroCostBreakdown();

  let calculatedLineCount = 0;
  let unpricedLineCount = 0;
  let errorLineCount = 0;

  for (const workload of lines) {
    const normalizedModelId = workload.modelId.trim();
    const model = findModelByProviderAndId(workload.provider, normalizedModelId);

    if (!model) {
      unpricedLineCount += 1;
      analyzedLines.push({
        status: "unpriced_model",
        lineId: workload.id,
        provider: workload.provider,
        modelId: normalizedModelId,
        workload,
        reason: `No verified pricing found for ${workload.provider} / "${normalizedModelId}".`,
      });
      continue;
    }

    let result: MonthlyWorkloadCostResult;
    try {
      result = calculateMonthlyWorkloadCost({
        workload,
        pricing: model.pricing,
      });
      validateLineResultNumbers(result);
    } catch (error) {
      errorLineCount += 1;
      analyzedLines.push({
        status: "calculation_error",
        lineId: workload.id,
        provider: workload.provider,
        modelId: model.id,
        workload,
        model,
        errorMessage: toSafeErrorMessage(error),
      });
      continue;
    }

    calculatedLineCount += 1;
    analyzedLines.push({
      status: "calculated",
      lineId: workload.id,
      provider: workload.provider,
      modelId: model.id,
      workload,
      model,
      result,
    });
  }

  for (const line of analyzedLines) {
    if (line.status !== "calculated") {
      continue;
    }

    const { tokens, costs } = line.result;

    aggregateTokens.monthlyInputTokens = addSafeNonNegativeIntegers(
      aggregateTokens.monthlyInputTokens,
      tokens.monthlyInputTokens,
      "monthlyInputTokens"
    );
    aggregateTokens.monthlyOutputTokens = addSafeNonNegativeIntegers(
      aggregateTokens.monthlyOutputTokens,
      tokens.monthlyOutputTokens,
      "monthlyOutputTokens"
    );
    aggregateTokens.monthlyTotalTokens = addSafeNonNegativeIntegers(
      aggregateTokens.monthlyTotalTokens,
      tokens.monthlyTotalTokens,
      "monthlyTotalTokens"
    );
    aggregateTokens.syncUncachedInputTokens = addSafeNonNegativeIntegers(
      aggregateTokens.syncUncachedInputTokens,
      tokens.syncUncachedInputTokens,
      "syncUncachedInputTokens"
    );
    aggregateTokens.syncCachedInputTokens = addSafeNonNegativeIntegers(
      aggregateTokens.syncCachedInputTokens,
      tokens.syncCachedInputTokens,
      "syncCachedInputTokens"
    );
    aggregateTokens.batchUncachedInputTokens = addSafeNonNegativeIntegers(
      aggregateTokens.batchUncachedInputTokens,
      tokens.batchUncachedInputTokens,
      "batchUncachedInputTokens"
    );
    aggregateTokens.batchCachedInputTokens = addSafeNonNegativeIntegers(
      aggregateTokens.batchCachedInputTokens,
      tokens.batchCachedInputTokens,
      "batchCachedInputTokens"
    );
    aggregateTokens.syncOutputTokens = addSafeNonNegativeIntegers(
      aggregateTokens.syncOutputTokens,
      tokens.syncOutputTokens,
      "syncOutputTokens"
    );
    aggregateTokens.batchOutputTokens = addSafeNonNegativeIntegers(
      aggregateTokens.batchOutputTokens,
      tokens.batchOutputTokens,
      "batchOutputTokens"
    );

    aggregateCosts.syncUncachedInputCost = addFiniteNonNegativeNumbers(
      aggregateCosts.syncUncachedInputCost,
      costs.syncUncachedInputCost,
      "syncUncachedInputCost"
    );
    aggregateCosts.syncCachedInputCost = addFiniteNonNegativeNumbers(
      aggregateCosts.syncCachedInputCost,
      costs.syncCachedInputCost,
      "syncCachedInputCost"
    );
    aggregateCosts.batchUncachedInputCost = addFiniteNonNegativeNumbers(
      aggregateCosts.batchUncachedInputCost,
      costs.batchUncachedInputCost,
      "batchUncachedInputCost"
    );
    aggregateCosts.batchCachedInputCost = addFiniteNonNegativeNumbers(
      aggregateCosts.batchCachedInputCost,
      costs.batchCachedInputCost,
      "batchCachedInputCost"
    );
    aggregateCosts.syncOutputCost = addFiniteNonNegativeNumbers(
      aggregateCosts.syncOutputCost,
      costs.syncOutputCost,
      "syncOutputCost"
    );
    aggregateCosts.batchOutputCost = addFiniteNonNegativeNumbers(
      aggregateCosts.batchOutputCost,
      costs.batchOutputCost,
      "batchOutputCost"
    );
    aggregateCosts.totalInputCost = addFiniteNonNegativeNumbers(
      aggregateCosts.totalInputCost,
      costs.totalInputCost,
      "totalInputCost"
    );
    aggregateCosts.totalOutputCost = addFiniteNonNegativeNumbers(
      aggregateCosts.totalOutputCost,
      costs.totalOutputCost,
      "totalOutputCost"
    );
    aggregateCosts.totalKnownMonthlyCost = addFiniteNonNegativeNumbers(
      aggregateCosts.totalKnownMonthlyCost,
      costs.totalKnownMonthlyCost,
      "totalKnownMonthlyCost"
    );
  }

  return {
    lines: analyzedLines,
    aggregate: {
      totalKnownMonthlySpend: aggregateCosts.totalKnownMonthlyCost,
      totalKnownMonthlyInputCost: aggregateCosts.totalInputCost,
      totalKnownMonthlyOutputCost: aggregateCosts.totalOutputCost,
      tokens: aggregateTokens,
      costs: aggregateCosts,
      totalLineCount: lines.length,
      calculatedLineCount,
      unpricedLineCount,
      errorLineCount,
      isPartial: unpricedLineCount > 0 || errorLineCount > 0,
    },
  };
}
