import {
  calculateStandardTokenCost,
  type StandardTokenRates,
} from "@/lib/cost-engine/standard-cost";

export interface WorkloadCostInput {
  /** Non-negative safe integer count of API requests per month. */
  requestsPerMonth: number;
  /** Non-negative safe integer count of input tokens per request. */
  inputTokensPerRequest: number;
  /** Non-negative safe integer count of output tokens per request. */
  outputTokensPerRequest: number;
  /** Standard input and output prices in USD per 1,000,000 tokens. */
  rates: StandardTokenRates;
}

export interface WorkloadCostResult {
  /** Total monthly input tokens (`requestsPerMonth * inputTokensPerRequest`). */
  monthlyInputTokens: number;
  /** Total monthly output tokens (`requestsPerMonth * outputTokensPerRequest`). */
  monthlyOutputTokens: number;
  /** Combined monthly tokens (`monthlyInputTokens + monthlyOutputTokens`). */
  monthlyTotalTokens: number;
  /** Monthly input token cost in USD (unrounded). */
  monthlyInputCost: number;
  /** Monthly output token cost in USD (unrounded). */
  monthlyOutputCost: number;
  /** Combined monthly token cost in USD (unrounded). */
  monthlyTotalCost: number;
}

function assertNonNegativeSafeInteger(value: number, fieldName: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative safe integer`);
  }
}

function multiplySafeNonNegativeIntegers(
  a: number,
  b: number,
  resultName: string
): number {
  if (a === 0 || b === 0) {
    return 0;
  }

  if (a > Math.floor(Number.MAX_SAFE_INTEGER / b)) {
    throw new RangeError(
      `${resultName} exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }

  const product = a * b;
  if (!Number.isSafeInteger(product)) {
    throw new RangeError(
      `${resultName} exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }

  return product;
}

function addSafeNonNegativeIntegers(
  a: number,
  b: number,
  resultName: string
): number {
  if (a > Number.MAX_SAFE_INTEGER - b) {
    throw new RangeError(
      `${resultName} exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }

  return a + b;
}

/**
 * Pure helper that computes monthly token volumes and baseline standard costs
 * for a single workload line by delegating token pricing to `calculateStandardTokenCost`.
 */
export function calculateWorkloadCost({
  requestsPerMonth,
  inputTokensPerRequest,
  outputTokensPerRequest,
  rates,
}: WorkloadCostInput): WorkloadCostResult {
  assertNonNegativeSafeInteger(requestsPerMonth, "requestsPerMonth");
  assertNonNegativeSafeInteger(inputTokensPerRequest, "inputTokensPerRequest");
  assertNonNegativeSafeInteger(
    outputTokensPerRequest,
    "outputTokensPerRequest"
  );

  const monthlyInputTokens = multiplySafeNonNegativeIntegers(
    requestsPerMonth,
    inputTokensPerRequest,
    "monthlyInputTokens"
  );
  const monthlyOutputTokens = multiplySafeNonNegativeIntegers(
    requestsPerMonth,
    outputTokensPerRequest,
    "monthlyOutputTokens"
  );
  const monthlyTotalTokens = addSafeNonNegativeIntegers(
    monthlyInputTokens,
    monthlyOutputTokens,
    "monthlyTotalTokens"
  );

  const { inputCost, outputCost, totalCost } = calculateStandardTokenCost({
    inputTokens: monthlyInputTokens,
    outputTokens: monthlyOutputTokens,
    rates,
  });

  return {
    monthlyInputTokens,
    monthlyOutputTokens,
    monthlyTotalTokens,
    monthlyInputCost: inputCost,
    monthlyOutputCost: outputCost,
    monthlyTotalCost: totalCost,
  };
}
