import { calculateStandardTokenCost } from "@/lib/cost-engine/standard-cost";
import type { CacheWritePrice } from "@/types";

export interface CachingCostInput {
  /** Non-negative safe integer count of total input tokens. */
  totalInputTokens: number;
  /** Percentage of input tokens eligible for prompt prefix caching (0 to 100). */
  cacheablePrefixShare: number;
  /** Standard uncached input rate in USD per 1,000,000 tokens. */
  inputPricePerMillion: number;
  /** Optional cached-input read rate in USD per 1,000,000 tokens. */
  cachedInputPricePerMillion?: number;
  /** Optional cache-write pricing tiers keyed by retention duration. */
  cacheWritePrices?: readonly CacheWritePrice[];
  /** Optional requested cache-write retention duration in minutes (positive integer). */
  cacheWriteDurationMinutes?: number;
}

export interface CachingCostResult {
  /** Integer count of tokens allocated to the cacheable prefix (floored). */
  cacheableInputTokens: number;
  /** Integer remainder of input tokens (`totalInputTokens - cacheableInputTokens`). */
  nonCacheableInputTokens: number;
  /** Cost of cached-input reads in USD (unrounded). */
  cachedInputCost: number;
  /** Cost of non-cacheable (or fallback standard) input tokens in USD (unrounded). */
  nonCacheableInputCost: number;
  /**
   * Cost of cache writes in USD (unrounded), or `null` when cache-write pricing
   * is unavailable for the supplied configuration (never assumed free).
   */
  cacheWriteCost: number | null;
  /** Total known input cost in USD (unrounded). */
  totalInputCost: number;
  /** True when a matching cache-write pricing tier was found for this calculation. */
  isCacheWriteSupported: boolean;
  /**
   * True only when all caching pricing components required for this calculation
   * (cached-input rate and applicable cache-write pricing) were supplied.
   */
  isCachingFullySupported: boolean;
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

function assertValidPercentage(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new RangeError(
      `${fieldName} must be a finite number between 0 and 100`
    );
  }
}

function calculateInputOnlyCost(tokens: number, pricePerMillion: number): number {
  return calculateStandardTokenCost({
    inputTokens: tokens,
    outputTokens: 0,
    rates: {
      inputPricePerMillion: pricePerMillion,
      outputPricePerMillion: 0,
    },
  }).inputCost;
}

/**
 * Deterministic integer token allocation rule:
 * - `cacheableInputTokens = Math.floor((totalInputTokens * cacheablePrefixShare) / 100)`
 *   (with exact short-circuits for 0% -> 0 and 100% -> totalInputTokens).
 * - `nonCacheableInputTokens = totalInputTokens - cacheableInputTokens`.
 *
 * Guarantees `cacheableInputTokens + nonCacheableInputTokens === totalInputTokens`
 * with zero lost tokens and conservative (never overstated) cacheable allocation.
 */
function allocateCacheableTokens(
  totalInputTokens: number,
  cacheablePrefixShare: number
): { cacheableInputTokens: number; nonCacheableInputTokens: number } {
  if (totalInputTokens === 0 || cacheablePrefixShare === 0) {
    return {
      cacheableInputTokens: 0,
      nonCacheableInputTokens: totalInputTokens,
    };
  }

  if (cacheablePrefixShare === 100) {
    return {
      cacheableInputTokens: totalInputTokens,
      nonCacheableInputTokens: 0,
    };
  }

  if (
    totalInputTokens >
    Math.floor(Number.MAX_SAFE_INTEGER / cacheablePrefixShare)
  ) {
    throw new RangeError(
      `totalInputTokens allocation exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }

  const scaled = totalInputTokens * cacheablePrefixShare;
  if (!Number.isFinite(scaled) || scaled > Number.MAX_SAFE_INTEGER) {
    throw new RangeError(
      `totalInputTokens allocation exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }

  const cacheableInputTokens = Math.floor(scaled / 100);
  const nonCacheableInputTokens = totalInputTokens - cacheableInputTokens;

  return {
    cacheableInputTokens,
    nonCacheableInputTokens,
  };
}

/**
 * Pure helper that computes prompt-caching input costs in USD.
 * - Reuses `calculateStandardTokenCost` for all token-to-USD math.
 * - Falls back to standard pricing when `cachedInputPricePerMillion` is missing.
 * - Never assumes cache writes are free when cache-write pricing or the requested
 *   duration tier is unavailable.
 */
export function calculateCachingCost({
  totalInputTokens,
  cacheablePrefixShare,
  inputPricePerMillion,
  cachedInputPricePerMillion,
  cacheWritePrices,
  cacheWriteDurationMinutes,
}: CachingCostInput): CachingCostResult {
  assertNonNegativeSafeInteger(totalInputTokens, "totalInputTokens");
  assertValidPercentage(cacheablePrefixShare, "cacheablePrefixShare");
  assertNonNegativeFiniteNumber(inputPricePerMillion, "inputPricePerMillion");

  if (cachedInputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      cachedInputPricePerMillion,
      "cachedInputPricePerMillion"
    );
  }

  if (cacheWriteDurationMinutes !== undefined) {
    assertPositiveSafeInteger(
      cacheWriteDurationMinutes,
      "cacheWriteDurationMinutes"
    );
  }

  if (cacheWritePrices !== undefined) {
    const seenDurations = new Set<number>();
    for (const tier of cacheWritePrices) {
      assertPositiveSafeInteger(
        tier.durationMinutes,
        "cacheWritePrices[].durationMinutes"
      );
      assertNonNegativeFiniteNumber(
        tier.pricePerMillion,
        "cacheWritePrices[].pricePerMillion"
      );
      if (seenDurations.has(tier.durationMinutes)) {
        throw new RangeError(
          `Duplicate cache-write duration: ${tier.durationMinutes} minutes`
        );
      }
      seenDurations.add(tier.durationMinutes);
    }
  }

  const { cacheableInputTokens, nonCacheableInputTokens } =
    allocateCacheableTokens(totalInputTokens, cacheablePrefixShare);

  // Without a published cached-input rate, price all input tokens at the standard rate.
  if (cachedInputPricePerMillion === undefined) {
    const standardInputCost = calculateInputOnlyCost(
      totalInputTokens,
      inputPricePerMillion
    );

    return {
      cacheableInputTokens,
      nonCacheableInputTokens,
      cachedInputCost: 0,
      nonCacheableInputCost: standardInputCost,
      cacheWriteCost: null,
      totalInputCost: standardInputCost,
      isCacheWriteSupported: false,
      isCachingFullySupported: false,
    };
  }

  const nonCacheableInputCost = calculateInputOnlyCost(
    nonCacheableInputTokens,
    inputPricePerMillion
  );
  const cachedInputCost = calculateInputOnlyCost(
    cacheableInputTokens,
    cachedInputPricePerMillion
  );

  // Resolve exact matching cache-write tier if supplied.
  let matchingWriteTier: CacheWritePrice | undefined;
  if (cacheWritePrices && cacheWritePrices.length > 0) {
    if (cacheWriteDurationMinutes !== undefined) {
      matchingWriteTier = cacheWritePrices.find(
        (tier) => tier.durationMinutes === cacheWriteDurationMinutes
      );
    } else if (cacheWritePrices.length === 1) {
      matchingWriteTier = cacheWritePrices[0];
    }
  }

  const isCacheWriteSupported = matchingWriteTier !== undefined;

  // Zero cacheable tokens never incur a cache-write charge.
  if (cacheableInputTokens === 0) {
    return {
      cacheableInputTokens,
      nonCacheableInputTokens,
      cachedInputCost: 0,
      nonCacheableInputCost,
      cacheWriteCost: 0,
      totalInputCost: nonCacheableInputCost,
      isCacheWriteSupported,
      isCachingFullySupported: isCacheWriteSupported,
    };
  }

  // Missing cache-write pricing or unmatched duration: never assume cache writes are free.
  if (matchingWriteTier === undefined) {
    return {
      cacheableInputTokens,
      nonCacheableInputTokens,
      cachedInputCost,
      nonCacheableInputCost,
      cacheWriteCost: null,
      totalInputCost: nonCacheableInputCost + cachedInputCost,
      isCacheWriteSupported: false,
      isCachingFullySupported: false,
    };
  }

  const cacheWriteCost = calculateInputOnlyCost(
    cacheableInputTokens,
    matchingWriteTier.pricePerMillion
  );

  return {
    cacheableInputTokens,
    nonCacheableInputTokens,
    cachedInputCost,
    nonCacheableInputCost,
    cacheWriteCost,
    totalInputCost: nonCacheableInputCost + cachedInputCost + cacheWriteCost,
    isCacheWriteSupported: true,
    isCachingFullySupported: true,
  };
}
