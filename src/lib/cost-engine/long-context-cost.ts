import {
  calculateStandardTokenCost,
  type StandardTokenRates,
} from "@/lib/cost-engine/standard-cost";

/** Pricing tier selected for a request based on its input token count. */
export type LongContextPricingTier = "standard" | "long_context";

/** Long-context threshold and rates (structurally compatible with `LongContextPricing`). */
export interface LongContextPricingConfig {
  /** Input token count strictly above which long-context rates apply (positive safe integer). */
  thresholdInputTokens: number;
  /** Long-context input and output rates in USD per 1,000,000 tokens. */
  rates: StandardTokenRates;
}

export interface LongContextCostInput {
  /** Non-negative safe integer count of input tokens for the request. */
  inputTokens: number;
  /** Non-negative safe integer count of output tokens for the request. */
  outputTokens: number;
  /** Standard input and output rates in USD per 1,000,000 tokens. */
  standardRates: StandardTokenRates;
  /** Optional long-context pricing configuration. */
  longContextPricing?: LongContextPricingConfig;
}

export interface LongContextCostResult {
  /** True when `inputTokens` strictly exceeds `longContextPricing.thresholdInputTokens`. */
  isLongContextTriggered: boolean;
  /** Applied pricing tier (`"standard"` or `"long_context"`). */
  appliedPricingTier: LongContextPricingTier;
  /** Request input token cost in USD (unrounded). */
  inputCost: number;
  /** Request output token cost in USD (unrounded). */
  outputCost: number;
  /** Request total cost in USD (unrounded). */
  totalCost: number;
  /** The exact input/output rates applied to the request. */
  appliedRates: StandardTokenRates;
}

function assertNonNegativeSafeInteger(value: number, fieldName: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative safe integer`);
  }
}

function assertPositiveSafeInteger(value: number, fieldName: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${fieldName} must be a positive safe integer`);
  }
}

function assertNonNegativeFiniteNumber(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a finite, non-negative number`);
  }
}

function assertValidRates(rates: StandardTokenRates, prefix: string): void {
  assertNonNegativeFiniteNumber(
    rates.inputPricePerMillion,
    `${prefix}.inputPricePerMillion`
  );
  assertNonNegativeFiniteNumber(
    rates.outputPricePerMillion,
    `${prefix}.outputPricePerMillion`
  );
}

/**
 * Pure helper that computes request token costs with optional long-context pricing.
 * - Uses standard rates when no long-context config exists or `inputTokens <= threshold`.
 * - Triggers long-context pricing strictly when `inputTokens > threshold`, applying
 *   the long-context rates to the entire request via `calculateStandardTokenCost`.
 * - Validates all supplied pricing configurations up front rather than silently falling back.
 */
export function calculateLongContextCost({
  inputTokens,
  outputTokens,
  standardRates,
  longContextPricing,
}: LongContextCostInput): LongContextCostResult {
  assertNonNegativeSafeInteger(inputTokens, "inputTokens");
  assertNonNegativeSafeInteger(outputTokens, "outputTokens");
  assertValidRates(standardRates, "standardRates");

  if (longContextPricing !== undefined) {
    assertPositiveSafeInteger(
      longContextPricing.thresholdInputTokens,
      "longContextPricing.thresholdInputTokens"
    );
    assertValidRates(longContextPricing.rates, "longContextPricing.rates");
  }

  const isLongContextTriggered =
    longContextPricing !== undefined &&
    inputTokens > longContextPricing.thresholdInputTokens;

  const appliedPricingTier: LongContextPricingTier = isLongContextTriggered
    ? "long_context"
    : "standard";

  const selectedRates = isLongContextTriggered
    ? longContextPricing.rates
    : standardRates;

  const appliedRates: StandardTokenRates = {
    inputPricePerMillion: selectedRates.inputPricePerMillion,
    outputPricePerMillion: selectedRates.outputPricePerMillion,
  };

  const { inputCost, outputCost, totalCost } = calculateStandardTokenCost({
    inputTokens,
    outputTokens,
    rates: appliedRates,
  });

  return {
    isLongContextTriggered,
    appliedPricingTier,
    inputCost,
    outputCost,
    totalCost,
    appliedRates,
  };
}
