import { calculateBatchCost } from "@/lib/cost-engine/batch-cost";
import { calculateCachingCost } from "@/lib/cost-engine/caching-cost";
import {
  calculateLongContextCost,
  type LongContextPricingTier,
} from "@/lib/cost-engine/long-context-cost";
import { calculateStandardTokenCost } from "@/lib/cost-engine/standard-cost";
import {
  calculateTimeDependentCost,
  type HolidayStatus,
} from "@/lib/cost-engine/time-dependent-cost";
import { calculateWorkloadCost } from "@/lib/cost-engine/workload-cost";
import type {
  ModelPricing,
  TimeDependentPricingSchedule,
  WorkloadLine,
} from "@/types";

export type MonthlyWorkloadFields = Pick<
  WorkloadLine,
  | "requestsPerMonth"
  | "inputTokensPerRequest"
  | "outputTokensPerRequest"
  | "cacheablePrefixShare"
  | "batchEligibleShare"
>;

export type MonthlyWorkloadPricing = Pick<
  ModelPricing,
  | "inputPricePerMillion"
  | "outputPricePerMillion"
  | "cachedInputPricePerMillion"
  | "batchInputPricePerMillion"
  | "batchOutputPricePerMillion"
  | "batchCachedInputPricePerMillion"
  | "batchStacksWithCaching"
  | "longContextPricing"
  | "timeDependentSchedule"
>;

export interface MonthlyWorkloadCostOptions {
  /** Optional share of monthly requests occurring during scheduled UTC peak windows (0–100). */
  peakTrafficShare?: number;
  /**
   * Explicit caller assertion stating whether `peakTrafficShare` already
   * excludes holiday-excluded peak traffic when the schedule enables holiday
   * exclusions. Never inferred; defaults to unadjusted when omitted or false.
   */
  peakTrafficShareAdjustedForHolidays?: boolean;
}

export interface MonthlyWorkloadCostInput {
  workload: MonthlyWorkloadFields;
  pricing: MonthlyWorkloadPricing;
  options?: MonthlyWorkloadCostOptions;
}

export type MonthlyWorkloadWarningCode =
  | "cached_input_price_missing"
  | "batch_input_price_missing"
  | "batch_output_price_missing"
  | "batch_caching_stacking_unverified"
  | "batch_cached_input_price_missing"
  | "long_context_cached_input_price_missing"
  | "long_context_batch_input_price_missing"
  | "long_context_batch_output_price_missing"
  | "long_context_batch_cached_input_price_missing"
  | "time_dependent_traffic_share_missing"
  | "time_dependent_holiday_status_unknown"
  | "long_context_time_dependent_rates_unavailable";

export interface MonthlyWorkloadWarning {
  code: MonthlyWorkloadWarningCode;
  message: string;
}

export interface MonthlyWorkloadTokenBreakdown {
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  monthlyTotalTokens: number;
  syncUncachedInputTokens: number;
  syncCachedInputTokens: number;
  batchUncachedInputTokens: number;
  batchCachedInputTokens: number;
  syncOutputTokens: number;
  batchOutputTokens: number;
}

export interface MonthlyWorkloadCostBreakdown {
  syncUncachedInputCost: number;
  syncCachedInputCost: number;
  batchUncachedInputCost: number;
  batchCachedInputCost: number;
  syncOutputCost: number;
  batchOutputCost: number;
  totalInputCost: number;
  totalOutputCost: number;
  /** Sum of all accurately priced token costs in USD (unrounded). */
  totalKnownMonthlyCost: number;
}

export interface MonthlyWorkloadMetadata {
  appliedContextTier: LongContextPricingTier;
  isLongContextTriggered: boolean;
  /** Configured long-context threshold in input tokens per request, or `null` if unconfigured. */
  longContextThresholdInputTokens: number | null;
  timeDependentApplied: boolean;
  /** Supplied UTC peak traffic share (0–100), or `null` when not provided. */
  peakTrafficShare: number | null;
  /** Explicit caller assertion on whether `peakTrafficShare` is holiday-adjusted, or `null` when omitted. */
  peakTrafficShareAdjustedForHolidays: boolean | null;
  peakRequests: number | null;
  offPeakRequests: number | null;
  peakInputTokens: number | null;
  offPeakInputTokens: number | null;
  peakOutputTokens: number | null;
  offPeakOutputTokens: number | null;
  holidayStatus: HolidayStatus;
  batchApplied: boolean;
  cachingApplied: boolean;
  batchCachingStacked: boolean;
  warnings: MonthlyWorkloadWarning[];
}

export interface MonthlyWorkloadCostResult {
  tokens: MonthlyWorkloadTokenBreakdown;
  costs: MonthlyWorkloadCostBreakdown;
  metadata: MonthlyWorkloadMetadata;
}

interface ActiveGroupRates {
  inputPricePerMillion: number;
  outputPricePerMillion: number;
  cachedInputPricePerMillion?: number;
  batchInputPricePerMillion?: number;
  batchOutputPricePerMillion?: number;
  batchCachedInputPricePerMillion?: number;
  batchStacksWithCaching?: boolean;
  isLongContextTriggered: boolean;
}

interface PricedTokenGroup {
  syncUncachedInputTokens: number;
  syncCachedInputTokens: number;
  batchUncachedInputTokens: number;
  batchCachedInputTokens: number;
  syncOutputTokens: number;
  batchOutputTokens: number;
  syncUncachedInputCost: number;
  syncCachedInputCost: number;
  batchUncachedInputCost: number;
  batchCachedInputCost: number;
  syncOutputCost: number;
  batchOutputCost: number;
  batchApplied: boolean;
  cachingApplied: boolean;
  batchCachingStacked: boolean;
  warnings: MonthlyWorkloadWarning[];
}

function assertValidPercentage(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new RangeError(
      `${fieldName} must be a finite number between 0 and 100`
    );
  }
}

function assertNonNegativeFiniteNumber(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a finite, non-negative number`);
  }
}

function assertPositiveSafeInteger(value: number, fieldName: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${fieldName} must be a positive safe integer`);
  }
}

function assertSafePercentageAllocation(
  tokens: number,
  percentage: number,
  fieldName: string
): void {
  if (tokens === 0 || percentage === 0 || percentage === 100) {
    return;
  }

  if (tokens > Math.floor(Number.MAX_SAFE_INTEGER / percentage)) {
    throw new RangeError(
      `${fieldName} allocation exceeds the maximum safe integer (${Number.MAX_SAFE_INTEGER})`
    );
  }
}

function allocateSafeFloor(
  total: number,
  percentage: number,
  fieldName: string
): { allocated: number; remainder: number } {
  if (total === 0 || percentage === 0) {
    return { allocated: 0, remainder: total };
  }
  if (percentage === 100) {
    return { allocated: total, remainder: 0 };
  }

  assertSafePercentageAllocation(total, percentage, fieldName);
  const allocated = Math.floor((total * percentage) / 100);
  return { allocated, remainder: total - allocated };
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

function validateLongContextOptionalFields(
  pricing: MonthlyWorkloadPricing
): void {
  const longContext = pricing.longContextPricing;
  if (longContext === undefined) {
    return;
  }

  if (longContext.rates.cachedInputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      longContext.rates.cachedInputPricePerMillion,
      "pricing.longContextPricing.rates.cachedInputPricePerMillion"
    );
  }

  if (longContext.batchInputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      longContext.batchInputPricePerMillion,
      "pricing.longContextPricing.batchInputPricePerMillion"
    );
  }

  if (longContext.batchOutputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      longContext.batchOutputPricePerMillion,
      "pricing.longContextPricing.batchOutputPricePerMillion"
    );
  }

  if (longContext.cacheWritePrices !== undefined) {
    const seenDurations = new Set<number>();
    for (const tier of longContext.cacheWritePrices) {
      assertPositiveSafeInteger(
        tier.durationMinutes,
        "pricing.longContextPricing.cacheWritePrices[].durationMinutes"
      );
      assertNonNegativeFiniteNumber(
        tier.pricePerMillion,
        "pricing.longContextPricing.cacheWritePrices[].pricePerMillion"
      );
      if (seenDurations.has(tier.durationMinutes)) {
        throw new RangeError(
          `Duplicate long-context cache-write duration: ${tier.durationMinutes} minutes`
        );
      }
      seenDurations.add(tier.durationMinutes);
    }
  }
}

function validateScheduleOptionalCachedRates(
  schedule: TimeDependentPricingSchedule
): void {
  if (schedule.peakRates.cachedInputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      schedule.peakRates.cachedInputPricePerMillion,
      "pricing.timeDependentSchedule.peakRates.cachedInputPricePerMillion"
    );
  }

  if (schedule.offPeakRates.cachedInputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      schedule.offPeakRates.cachedInputPricePerMillion,
      "pricing.timeDependentSchedule.offPeakRates.cachedInputPricePerMillion"
    );
  }
}

function addUniqueWarning(
  target: MonthlyWorkloadWarning[],
  warning: MonthlyWorkloadWarning
): void {
  if (!target.some((existing) => existing.code === warning.code)) {
    target.push(warning);
  }
}

function priceTokenGroup(
  groupInputTokens: number,
  groupOutputTokens: number,
  cacheablePrefixShare: number,
  batchEligibleShare: number,
  rates: ActiveGroupRates
): PricedTokenGroup {
  const batchResult = calculateBatchCost({
    monthlyInputTokens: groupInputTokens,
    monthlyOutputTokens: groupOutputTokens,
    batchEligibleShare,
    inputPricePerMillion: rates.inputPricePerMillion,
    outputPricePerMillion: rates.outputPricePerMillion,
    batchInputPricePerMillion: rates.batchInputPricePerMillion,
    batchOutputPricePerMillion: rates.batchOutputPricePerMillion,
  });

  const warnings: MonthlyWorkloadWarning[] = [];
  const hasCachedInputRate = rates.cachedInputPricePerMillion !== undefined;
  const hasBatchInputRate = rates.batchInputPricePerMillion !== undefined;
  const hasBatchOutputRate = rates.batchOutputPricePerMillion !== undefined;

  if (batchResult.batchEligibleInputTokens > 0 && !hasBatchInputRate) {
    warnings.push(
      rates.isLongContextTriggered
        ? {
            code: "long_context_batch_input_price_missing",
            message:
              "Long-context batch input price is unavailable; batch-eligible input tokens were priced at the long-context standard input rate.",
          }
        : {
            code: "batch_input_price_missing",
            message:
              "Batch input price is unavailable; batch-eligible input tokens were priced at the standard input rate.",
          }
    );
  }

  if (batchResult.batchEligibleOutputTokens > 0 && !hasBatchOutputRate) {
    warnings.push(
      rates.isLongContextTriggered
        ? {
            code: "long_context_batch_output_price_missing",
            message:
              "Long-context batch output price is unavailable; batch-eligible output tokens were priced at the long-context standard output rate.",
          }
        : {
            code: "batch_output_price_missing",
            message:
              "Batch output price is unavailable; batch-eligible output tokens were priced at the standard output rate.",
          }
    );
  }

  assertSafePercentageAllocation(
    batchResult.nonBatchInputTokens,
    cacheablePrefixShare,
    "syncInputTokens"
  );

  let syncCachedInputTokens = 0;
  let syncUncachedInputTokens = batchResult.nonBatchInputTokens;
  let syncCachedInputCost = 0;
  let syncUncachedInputCost = 0;

  if (
    batchResult.nonBatchInputTokens > 0 &&
    cacheablePrefixShare > 0 &&
    !hasCachedInputRate
  ) {
    warnings.push(
      rates.isLongContextTriggered
        ? {
            code: "long_context_cached_input_price_missing",
            message:
              "Long-context cached input price is unavailable; cacheable synchronous input tokens were priced at the long-context standard input rate.",
          }
        : {
            code: "cached_input_price_missing",
            message:
              "Cached input price is unavailable; cacheable synchronous input tokens were priced at the standard input rate.",
          }
    );
    syncUncachedInputCost = calculateInputOnlyCost(
      batchResult.nonBatchInputTokens,
      rates.inputPricePerMillion
    );
  } else {
    const syncCaching = calculateCachingCost({
      totalInputTokens: batchResult.nonBatchInputTokens,
      cacheablePrefixShare,
      inputPricePerMillion: rates.inputPricePerMillion,
      cachedInputPricePerMillion: rates.cachedInputPricePerMillion,
    });

    if (hasCachedInputRate) {
      syncCachedInputTokens = syncCaching.cacheableInputTokens;
      syncUncachedInputTokens = syncCaching.nonCacheableInputTokens;
      syncCachedInputCost = syncCaching.cachedInputCost;
      syncUncachedInputCost = syncCaching.nonCacheableInputCost;
    } else {
      syncUncachedInputCost = syncCaching.nonCacheableInputCost;
    }
  }

  assertSafePercentageAllocation(
    batchResult.batchEligibleInputTokens,
    cacheablePrefixShare,
    "batchInputTokens"
  );

  let batchCachedInputTokens = 0;
  let batchUncachedInputTokens = batchResult.batchEligibleInputTokens;
  let batchCachedInputCost = 0;
  let batchUncachedInputCost = 0;

  if (
    hasBatchInputRate &&
    cacheablePrefixShare > 0 &&
    batchResult.batchEligibleInputTokens > 0
  ) {
    if (rates.batchStacksWithCaching === true) {
      if (rates.batchCachedInputPricePerMillion !== undefined) {
        const batchCaching = calculateCachingCost({
          totalInputTokens: batchResult.batchEligibleInputTokens,
          cacheablePrefixShare,
          inputPricePerMillion: rates.batchInputPricePerMillion!,
          cachedInputPricePerMillion: rates.batchCachedInputPricePerMillion,
        });

        batchCachedInputTokens = batchCaching.cacheableInputTokens;
        batchUncachedInputTokens = batchCaching.nonCacheableInputTokens;
        batchCachedInputCost = batchCaching.cachedInputCost;
        batchUncachedInputCost = batchCaching.nonCacheableInputCost;
      } else {
        warnings.push(
          rates.isLongContextTriggered
            ? {
                code: "long_context_batch_cached_input_price_missing",
                message:
                  "Long-context batch cached-input pricing is unavailable; discounts were not stacked on long-context batch input tokens.",
              }
            : {
                code: "batch_cached_input_price_missing",
                message:
                  "Batch and caching stacking is enabled, but no explicit batchCachedInputPricePerMillion was provided; batch input tokens were priced at batchInputPricePerMillion without stacking.",
              }
        );
        batchUncachedInputCost = batchResult.batchInputCost;
      }
    } else if (rates.batchStacksWithCaching === false) {
      batchUncachedInputCost = batchResult.batchInputCost;
    } else {
      warnings.push({
        code: "batch_caching_stacking_unverified",
        message:
          "Batch and prompt caching stacking behavior is unverified; discounts were not stacked on batch input tokens.",
      });
      batchUncachedInputCost = batchResult.batchInputCost;
    }
  } else if (hasBatchInputRate) {
    batchUncachedInputCost = batchResult.batchInputCost;
  } else {
    batchUncachedInputCost = calculateInputOnlyCost(
      batchResult.batchEligibleInputTokens,
      rates.inputPricePerMillion
    );
  }

  const syncOutputTokens = batchResult.nonBatchOutputTokens;
  const batchOutputTokens = batchResult.batchEligibleOutputTokens;
  const syncOutputCost = hasBatchOutputRate
    ? batchResult.standardOutputCost
    : calculateStandardTokenCost({
        inputTokens: 0,
        outputTokens: syncOutputTokens,
        rates: {
          inputPricePerMillion: 0,
          outputPricePerMillion: rates.outputPricePerMillion,
        },
      }).outputCost;
  const batchOutputCost = hasBatchOutputRate
    ? batchResult.batchOutputCost
    : calculateStandardTokenCost({
        inputTokens: 0,
        outputTokens: batchOutputTokens,
        rates: {
          inputPricePerMillion: 0,
          outputPricePerMillion: rates.outputPricePerMillion,
        },
      }).outputCost;

  return {
    syncUncachedInputTokens,
    syncCachedInputTokens,
    batchUncachedInputTokens,
    batchCachedInputTokens,
    syncOutputTokens,
    batchOutputTokens,
    syncUncachedInputCost,
    syncCachedInputCost,
    batchUncachedInputCost,
    batchCachedInputCost,
    syncOutputCost,
    batchOutputCost,
    batchApplied:
      (hasBatchInputRate && batchResult.batchEligibleInputTokens > 0) ||
      (hasBatchOutputRate && batchResult.batchEligibleOutputTokens > 0),
    cachingApplied: syncCachedInputTokens > 0 || batchCachedInputTokens > 0,
    batchCachingStacked: batchCachedInputTokens > 0,
    warnings,
  };
}

/**
 * Unified monthly workload cost calculator (Stages 1 + 7C + 7D).
 * Combines per-request long-context tier selection, UTC time-dependent peak /
 * off-peak request allocation, monthly volume scaling, sync vs. batch
 * allocation, sync prompt caching, and provider-specific batch + caching
 * stacking rules using disjoint token buckets.
 *
 * Does not yet include cache-write costs, hourly cache-storage costs, or routing.
 */
export function calculateMonthlyWorkloadCost({
  workload,
  pricing,
  options,
}: MonthlyWorkloadCostInput): MonthlyWorkloadCostResult {
  assertValidPercentage(
    workload.cacheablePrefixShare,
    "workload.cacheablePrefixShare"
  );
  assertValidPercentage(
    workload.batchEligibleShare,
    "workload.batchEligibleShare"
  );

  if (options?.peakTrafficShare !== undefined) {
    assertValidPercentage(
      options.peakTrafficShare,
      "options.peakTrafficShare"
    );
  }

  if (
    options?.peakTrafficShareAdjustedForHolidays !== undefined &&
    typeof options.peakTrafficShareAdjustedForHolidays !== "boolean"
  ) {
    throw new RangeError(
      "options.peakTrafficShareAdjustedForHolidays must be a boolean when provided"
    );
  }

  if (pricing.cachedInputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      pricing.cachedInputPricePerMillion,
      "pricing.cachedInputPricePerMillion"
    );
  }

  if (pricing.batchInputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      pricing.batchInputPricePerMillion,
      "pricing.batchInputPricePerMillion"
    );
  }

  if (pricing.batchOutputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      pricing.batchOutputPricePerMillion,
      "pricing.batchOutputPricePerMillion"
    );
  }

  if (pricing.batchCachedInputPricePerMillion !== undefined) {
    assertNonNegativeFiniteNumber(
      pricing.batchCachedInputPricePerMillion,
      "pricing.batchCachedInputPricePerMillion"
    );
  }

  if (
    pricing.batchStacksWithCaching !== undefined &&
    typeof pricing.batchStacksWithCaching !== "boolean"
  ) {
    throw new RangeError(
      "pricing.batchStacksWithCaching must be a boolean when provided"
    );
  }

  // 1. Validate per-request token counts, standard rates, and long-context config.
  const contextDecision = calculateLongContextCost({
    inputTokens: workload.inputTokensPerRequest,
    outputTokens: workload.outputTokensPerRequest,
    standardRates: {
      inputPricePerMillion: pricing.inputPricePerMillion,
      outputPricePerMillion: pricing.outputPricePerMillion,
    },
    longContextPricing: pricing.longContextPricing,
  });

  validateLongContextOptionalFields(pricing);

  const isLongContextTriggered = contextDecision.isLongContextTriggered;
  const appliedContextTier = contextDecision.appliedPricingTier;
  const longContextThresholdInputTokens =
    pricing.longContextPricing?.thresholdInputTokens ?? null;

  const baseGroupRates: ActiveGroupRates = {
    inputPricePerMillion: contextDecision.appliedRates.inputPricePerMillion,
    outputPricePerMillion: contextDecision.appliedRates.outputPricePerMillion,
    cachedInputPricePerMillion: isLongContextTriggered
      ? pricing.longContextPricing?.rates.cachedInputPricePerMillion
      : pricing.cachedInputPricePerMillion,
    batchInputPricePerMillion: isLongContextTriggered
      ? pricing.longContextPricing?.batchInputPricePerMillion
      : pricing.batchInputPricePerMillion,
    batchOutputPricePerMillion: isLongContextTriggered
      ? pricing.longContextPricing?.batchOutputPricePerMillion
      : pricing.batchOutputPricePerMillion,
    batchCachedInputPricePerMillion: isLongContextTriggered
      ? undefined
      : pricing.batchCachedInputPricePerMillion,
    batchStacksWithCaching: pricing.batchStacksWithCaching,
    isLongContextTriggered,
  };

  // 2. Validate requestsPerMonth and compute safe monthly token totals.
  const baseline = calculateWorkloadCost({
    requestsPerMonth: workload.requestsPerMonth,
    inputTokensPerRequest: workload.inputTokensPerRequest,
    outputTokensPerRequest: workload.outputTokensPerRequest,
    rates: {
      inputPricePerMillion: baseGroupRates.inputPricePerMillion,
      outputPricePerMillion: baseGroupRates.outputPricePerMillion,
    },
  });

  const warnings: MonthlyWorkloadWarning[] = [];
  const schedule = pricing.timeDependentSchedule;
  const peakTrafficShare = options?.peakTrafficShare ?? null;
  const peakTrafficShareAdjustedForHolidays =
    options?.peakTrafficShareAdjustedForHolidays ?? null;

  // Validate schedule structure and rates eagerly whenever a schedule is configured
  // (reusing calculateTimeDependentCost's validation without using a synthetic date
  // to classify the month's holiday status).
  if (schedule !== undefined) {
    validateScheduleOptionalCachedRates(schedule);
    calculateTimeDependentCost({
      inputTokens: 0,
      outputTokens: 0,
      standardRates: {
        inputPricePerMillion: baseGroupRates.inputPricePerMillion,
        outputPricePerMillion: baseGroupRates.outputPricePerMillion,
      },
      schedule,
      requestTimestamp: "2026-01-01T00:00:00Z",
    });
  }

  let timeDependentApplied = false;
  let holidayStatus: HolidayStatus = "not_applicable";
  let peakRequests: number | null = null;
  let offPeakRequests: number | null = null;
  let peakInputTokens: number | null = null;
  let offPeakInputTokens: number | null = null;
  let peakOutputTokens: number | null = null;
  let offPeakOutputTokens: number | null = null;

  let combined: PricedTokenGroup;

  if (schedule !== undefined && peakTrafficShare !== null) {
    // Allocate monthly requests deterministically into peak & off-peak groups.
    const requestSplit = allocateSafeFloor(
      workload.requestsPerMonth,
      peakTrafficShare,
      "requestsPerMonth"
    );
    peakRequests = requestSplit.allocated;
    offPeakRequests = requestSplit.remainder;

    const peakVolume = calculateWorkloadCost({
      requestsPerMonth: peakRequests,
      inputTokensPerRequest: workload.inputTokensPerRequest,
      outputTokensPerRequest: workload.outputTokensPerRequest,
      rates: {
        inputPricePerMillion: baseGroupRates.inputPricePerMillion,
        outputPricePerMillion: baseGroupRates.outputPricePerMillion,
      },
    });
    const offPeakVolume = calculateWorkloadCost({
      requestsPerMonth: offPeakRequests,
      inputTokensPerRequest: workload.inputTokensPerRequest,
      outputTokensPerRequest: workload.outputTokensPerRequest,
      rates: {
        inputPricePerMillion: baseGroupRates.inputPricePerMillion,
        outputPricePerMillion: baseGroupRates.outputPricePerMillion,
      },
    });

    peakInputTokens = peakVolume.monthlyInputTokens;
    peakOutputTokens = peakVolume.monthlyOutputTokens;
    offPeakInputTokens = offPeakVolume.monthlyInputTokens;
    offPeakOutputTokens = offPeakVolume.monthlyOutputTokens;

    const excludePeakOnHolidays =
      schedule.holidayExclusionPolicy.excludePeakOnHolidays;

    if (!excludePeakOnHolidays) {
      holidayStatus = "not_applicable";
    } else if (peakTrafficShareAdjustedForHolidays === true) {
      holidayStatus = "non_holiday";
    } else {
      holidayStatus = "unknown";
    }

    if (isLongContextTriggered) {
      // Never leak short-context time-dependent rates into long-context requests.
      addUniqueWarning(warnings, {
        code: "long_context_time_dependent_rates_unavailable",
        message:
          "Long-context pricing is triggered; short-context time-dependent peak/off-peak rates were not applied to avoid short-context rate leakage.",
      });

      if (holidayStatus === "unknown") {
        addUniqueWarning(warnings, {
          code: "time_dependent_holiday_status_unknown",
          message: `Holiday impact for "${schedule.holidayExclusionPolicy.calendar}" is unknown because peakTrafficShareAdjustedForHolidays was not explicitly confirmed as true.`,
        });
      }

      const peakGroup = priceTokenGroup(
        peakInputTokens,
        peakOutputTokens,
        workload.cacheablePrefixShare,
        workload.batchEligibleShare,
        baseGroupRates
      );
      const offPeakGroup = priceTokenGroup(
        offPeakInputTokens,
        offPeakOutputTokens,
        workload.cacheablePrefixShare,
        workload.batchEligibleShare,
        baseGroupRates
      );

      combined = mergePricedGroups(peakGroup, offPeakGroup);
    } else {
      const canApplyPeakRates = holidayStatus !== "unknown";

      if (!canApplyPeakRates) {
        addUniqueWarning(warnings, {
          code: "time_dependent_holiday_status_unknown",
          message: `Holiday impact for "${schedule.holidayExclusionPolicy.calendar}" is unknown because peakTrafficShareAdjustedForHolidays was not explicitly confirmed as true; peak-traffic requests fell back to standard rates.`,
        });
      }

      const peakGroupRates: ActiveGroupRates = canApplyPeakRates
        ? {
            ...baseGroupRates,
            inputPricePerMillion: schedule.peakRates.inputPricePerMillion,
            outputPricePerMillion: schedule.peakRates.outputPricePerMillion,
            cachedInputPricePerMillion:
              schedule.peakRates.cachedInputPricePerMillion,
          }
        : baseGroupRates;

      const offPeakGroupRates: ActiveGroupRates = {
        ...baseGroupRates,
        inputPricePerMillion: schedule.offPeakRates.inputPricePerMillion,
        outputPricePerMillion: schedule.offPeakRates.outputPricePerMillion,
        cachedInputPricePerMillion:
          schedule.offPeakRates.cachedInputPricePerMillion,
      };

      const peakTimeDependentUsed = peakRequests > 0 && canApplyPeakRates;
      const offPeakTimeDependentUsed = offPeakRequests > 0;
      timeDependentApplied = peakTimeDependentUsed || offPeakTimeDependentUsed;

      const peakGroup = priceTokenGroup(
        peakInputTokens,
        peakOutputTokens,
        workload.cacheablePrefixShare,
        workload.batchEligibleShare,
        peakGroupRates
      );
      const offPeakGroup = priceTokenGroup(
        offPeakInputTokens,
        offPeakOutputTokens,
        workload.cacheablePrefixShare,
        workload.batchEligibleShare,
        offPeakGroupRates
      );

      combined = mergePricedGroups(peakGroup, offPeakGroup);
    }
  } else {
    if (schedule !== undefined && peakTrafficShare === null) {
      holidayStatus = schedule.holidayExclusionPolicy.excludePeakOnHolidays
        ? "unknown"
        : "not_applicable";
      addUniqueWarning(warnings, {
        code: "time_dependent_traffic_share_missing",
        message:
          "Model has a time-dependent pricing schedule, but peakTrafficShare was not supplied; applied standard fallback pricing instead of guessing traffic distribution.",
      });
    }

    combined = priceTokenGroup(
      baseline.monthlyInputTokens,
      baseline.monthlyOutputTokens,
      workload.cacheablePrefixShare,
      workload.batchEligibleShare,
      baseGroupRates
    );
  }

  for (const warning of combined.warnings) {
    addUniqueWarning(warnings, warning);
  }

  const totalInputCost =
    combined.syncUncachedInputCost +
    combined.syncCachedInputCost +
    combined.batchUncachedInputCost +
    combined.batchCachedInputCost;
  const totalOutputCost = combined.syncOutputCost + combined.batchOutputCost;
  const totalKnownMonthlyCost = totalInputCost + totalOutputCost;

  return {
    tokens: {
      monthlyInputTokens: baseline.monthlyInputTokens,
      monthlyOutputTokens: baseline.monthlyOutputTokens,
      monthlyTotalTokens: baseline.monthlyTotalTokens,
      syncUncachedInputTokens: combined.syncUncachedInputTokens,
      syncCachedInputTokens: combined.syncCachedInputTokens,
      batchUncachedInputTokens: combined.batchUncachedInputTokens,
      batchCachedInputTokens: combined.batchCachedInputTokens,
      syncOutputTokens: combined.syncOutputTokens,
      batchOutputTokens: combined.batchOutputTokens,
    },
    costs: {
      syncUncachedInputCost: combined.syncUncachedInputCost,
      syncCachedInputCost: combined.syncCachedInputCost,
      batchUncachedInputCost: combined.batchUncachedInputCost,
      batchCachedInputCost: combined.batchCachedInputCost,
      syncOutputCost: combined.syncOutputCost,
      batchOutputCost: combined.batchOutputCost,
      totalInputCost,
      totalOutputCost,
      totalKnownMonthlyCost,
    },
    metadata: {
      appliedContextTier,
      isLongContextTriggered,
      longContextThresholdInputTokens,
      timeDependentApplied,
      peakTrafficShare,
      peakTrafficShareAdjustedForHolidays,
      peakRequests,
      offPeakRequests,
      peakInputTokens,
      offPeakInputTokens,
      peakOutputTokens,
      offPeakOutputTokens,
      holidayStatus,
      batchApplied: combined.batchApplied,
      cachingApplied: combined.cachingApplied,
      batchCachingStacked: combined.batchCachingStacked,
      warnings,
    },
  };
}

function mergePricedGroups(
  a: PricedTokenGroup,
  b: PricedTokenGroup
): PricedTokenGroup {
  const warnings: MonthlyWorkloadWarning[] = [];
  for (const w of a.warnings) {
    addUniqueWarning(warnings, w);
  }
  for (const w of b.warnings) {
    addUniqueWarning(warnings, w);
  }

  return {
    syncUncachedInputTokens:
      a.syncUncachedInputTokens + b.syncUncachedInputTokens,
    syncCachedInputTokens: a.syncCachedInputTokens + b.syncCachedInputTokens,
    batchUncachedInputTokens:
      a.batchUncachedInputTokens + b.batchUncachedInputTokens,
    batchCachedInputTokens: a.batchCachedInputTokens + b.batchCachedInputTokens,
    syncOutputTokens: a.syncOutputTokens + b.syncOutputTokens,
    batchOutputTokens: a.batchOutputTokens + b.batchOutputTokens,
    syncUncachedInputCost: a.syncUncachedInputCost + b.syncUncachedInputCost,
    syncCachedInputCost: a.syncCachedInputCost + b.syncCachedInputCost,
    batchUncachedInputCost: a.batchUncachedInputCost + b.batchUncachedInputCost,
    batchCachedInputCost: a.batchCachedInputCost + b.batchCachedInputCost,
    syncOutputCost: a.syncOutputCost + b.syncOutputCost,
    batchOutputCost: a.batchOutputCost + b.batchOutputCost,
    batchApplied: a.batchApplied || b.batchApplied,
    cachingApplied: a.cachingApplied || b.cachingApplied,
    batchCachingStacked: a.batchCachingStacked || b.batchCachingStacked,
    warnings,
  };
}
