import type { TokenRateCard } from "@/types";

const TOKENS_PER_MILLION = 1_000_000;

/** Standard per-million-token input and output rates (USD). */
export type StandardTokenRates = Pick<
  TokenRateCard,
  "inputPricePerMillion" | "outputPricePerMillion"
>;

export interface StandardTokenCostInput {
  /** Non-negative integer count of input tokens. */
  inputTokens: number;
  /** Non-negative integer count of output tokens. */
  outputTokens: number;
  /** Standard input and output prices in USD per 1,000,000 tokens. */
  rates: StandardTokenRates;
}

export interface StandardTokenCostResult {
  /** Input token cost in USD (unrounded). */
  inputCost: number;
  /** Output token cost in USD (unrounded). */
  outputCost: number;
  /** Combined input and output cost in USD (unrounded). */
  totalCost: number;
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

/**
 * Pure helper that computes baseline standard token costs in USD.
 * Does not apply prompt caching, batch discounts, long-context tiers, or schedules.
 */
export function calculateStandardTokenCost({
  inputTokens,
  outputTokens,
  rates,
}: StandardTokenCostInput): StandardTokenCostResult {
  assertNonNegativeSafeInteger(inputTokens, "inputTokens");
  assertNonNegativeSafeInteger(outputTokens, "outputTokens");
  assertNonNegativeFiniteNumber(
    rates.inputPricePerMillion,
    "rates.inputPricePerMillion"
  );
  assertNonNegativeFiniteNumber(
    rates.outputPricePerMillion,
    "rates.outputPricePerMillion"
  );

  const inputCost = (inputTokens / TOKENS_PER_MILLION) * rates.inputPricePerMillion;
  const outputCost =
    (outputTokens / TOKENS_PER_MILLION) * rates.outputPricePerMillion;
  const totalCost = inputCost + outputCost;

  return {
    inputCost,
    outputCost,
    totalCost,
  };
}
