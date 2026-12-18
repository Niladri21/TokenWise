import { calculateStandardTokenCost } from "@/lib/cost-engine/standard-cost";

export interface BatchCostInput {
  /** Non-negative safe integer count of monthly input tokens. */
  monthlyInputTokens: number;
  /** Non-negative safe integer count of monthly output tokens. */
  monthlyOutputTokens: number;
  /** Percentage of requests eligible for asynchronous batch processing (0 to 100). */
  batchEligibleShare: number;
  /** Standard input rate in USD per 1,000,000 tokens. */
  inputPricePerMillion: number;
  /** Standard output rate in USD per 1,000,000 tokens. */
  outputPricePerMillion: number;
  /** Optional asynchronous batch input rate in USD per 1,000,000 tokens. */
  batchInputPricePerMillion?: number;
  /** Optional asynchronous batch output rate in USD per 1,000,000 tokens. */
  batchOutputPricePerMillion?: number;
}

export interface BatchCostResult {
  /** Integer count of input tokens allocated to batch processing (floored). */
  batchEligibleInputTokens: number;
  /** Integer remainder of input tokens (`monthlyInputTokens - batchEligibleInputTokens`). */
  nonBatchInputTokens: number;
  /** Integer count of output tokens allocated to batch processing (floored). */
  batchEligibleOutputTokens: number;
  /** Integer remainder of output tokens (`monthlyOutputTokens - batchEligibleOutputTokens`). */
  nonBatchOutputTokens: number;
  /** Cost of standard-priced input tokens in USD (unrounded). */
  standardInputCost: number;
  /** Cost of batch-priced input tokens in USD (unrounded). */
  batchInputCost: number;
  /** Cost of standard-priced output tokens in USD (unrounded). */
  standardOutputCost: number;
  /** Cost of batch-priced output tokens in USD (unrounded). */
  batchOutputCost: number;
  /** Combined standard + batch input cost in USD (unrounded). */
  totalInputCost: number;
  /** Combined standard + batch output cost in USD (unrounded). */
  totalOutputCost: number;
  /** Combined total monthly cost in USD (unrounded). */
  totalMonthlyCost: number;
  /** True only when both explicit batch input and batch output rates were supplied. */
  isBatchFullySupported: boolean;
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

function assertValidPercentage(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new RangeError(
      `${fieldName} must be a finite number between 0 and 100`
    );
  }
}

/**
 * Deterministic integer token allocation rule:
 * - `batchTokens = Math.floor((totalTokens * batchEligibleShare) / 100)`
 *   (with exact short-circuits for 0% -> 0 and 100% -> totalTokens).
 * - `nonBatchTokens = totalTokens - batchTokens`.
 *
 * Rejects intermediate products exceeding `Number.MAX_SAFE_INTEGER` to prevent
 * silent precision loss during allocation.
 */
function allocateBatchTokens(
  totalTokens: number,
  batchEligibleShare: number,
  fieldName: string
): { batchTokens: number; nonBatchTokens: number } {
  if (totalTokens === 0 || batchEligibleShare === 0) {
    return {
      batchTokens: 0,
      nonBatchTokens: totalTokens,
    };
  }

  if (batchEligibleShare === 100) {
    return {
      batchTokens: totalTokens,
      nonBatchTokens: 0,
    };
  }

  if (totalTokens > Math.floor(Number.MAX_SAFE_INTEGER / batchEligibleShare)) {
    throw new RangeError(
      `${fieldName} allocation exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }

  const scaled = totalTokens * batchEligibleShare;
  if (!Number.isFinite(scaled) || scaled > Number.MAX_SAFE_INTEGER) {
    throw new RangeError(
      `${fieldName} allocation exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }

  const batchTokens = Math.floor(scaled / 100);
  const nonBatchTokens = totalTokens - batchTokens;

  return {
    batchTokens,
    nonBatchTokens,
  };
}

/**
 * Pure helper that computes monthly costs when a percentage of workload tokens
 * is eligible for asynchronous batch processing.
 * - Reuses `calculateStandardTokenCost` for all token-to-USD math.
 * - Applies batch rates only where explicitly supplied; missing batch rates fall
 *   back to standard pricing without inventing a discount.
 */
export function calculateBatchCost({
  monthlyInputTokens,
  monthlyOutputTokens,
  batchEligibleShare,
  inputPricePerMillion,
  outputPricePerMillion,
  batchInputPricePerMillion,
  batchOutputPricePerMillion,
}: BatchCostInput): BatchCostResult {
  assertNonNegativeSafeInteger(monthlyInputTokens, "monthlyInputTokens");
  assertNonNegativeSafeInteger(monthlyOutputTokens, "monthlyOutputTokens");
  assertValidPercentage(batchEligibleShare, "batchEligibleShare");
  assertNonNegativeFiniteNumber(inputPricePerMillion, "inputPricePerMillion");
  assertNonNegativeFiniteNumber(outputPricePerMillion, "outputPricePerMillion");

  if (batchInputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      batchInputPricePerMillion,
      "batchInputPricePerMillion"
    );
  }

  if (batchOutputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      batchOutputPricePerMillion,
      "batchOutputPricePerMillion"
    );
  }

  const inputAllocation = allocateBatchTokens(
    monthlyInputTokens,
    batchEligibleShare,
    "monthlyInputTokens"
  );
  const outputAllocation = allocateBatchTokens(
    monthlyOutputTokens,
    batchEligibleShare,
    "monthlyOutputTokens"
  );

  const hasBatchInputRate = batchInputPricePerMillion !== undefined;
  const hasBatchOutputRate = batchOutputPricePerMillion !== undefined;
  const isBatchFullySupported = hasBatchInputRate && hasBatchOutputRate;

  const standardCosts = calculateStandardTokenCost({
    inputTokens: hasBatchInputRate
      ? inputAllocation.nonBatchTokens
      : monthlyInputTokens,
    outputTokens: hasBatchOutputRate
      ? outputAllocation.nonBatchTokens
      : monthlyOutputTokens,
    rates: {
      inputPricePerMillion,
      outputPricePerMillion,
    },
  });

  const batchCosts = calculateStandardTokenCost({
    inputTokens: hasBatchInputRate ? inputAllocation.batchTokens : 0,
    outputTokens: hasBatchOutputRate ? outputAllocation.batchTokens : 0,
    rates: {
      inputPricePerMillion: batchInputPricePerMillion ?? 0,
      outputPricePerMillion: batchOutputPricePerMillion ?? 0,
    },
  });

  const totalInputCost = standardCosts.inputCost + batchCosts.inputCost;
  const totalOutputCost = standardCosts.outputCost + batchCosts.outputCost;
  const totalMonthlyCost = totalInputCost + totalOutputCost;

  return {
    batchEligibleInputTokens: inputAllocation.batchTokens,
    nonBatchInputTokens: inputAllocation.nonBatchTokens,
    batchEligibleOutputTokens: outputAllocation.batchTokens,
    nonBatchOutputTokens: outputAllocation.nonBatchTokens,
    standardInputCost: standardCosts.inputCost,
    batchInputCost: batchCosts.inputCost,
    standardOutputCost: standardCosts.outputCost,
    batchOutputCost: batchCosts.outputCost,
    totalInputCost,
    totalOutputCost,
    totalMonthlyCost,
    isBatchFullySupported,
  };
}
