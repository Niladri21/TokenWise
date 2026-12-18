import { describe, expect, it } from "vitest";
import {
  calculateMonthlyWorkloadCost,
  type MonthlyWorkloadPricing,
} from "@/lib/cost-engine/monthly-workload-cost";
import { calculateWorkloadCost } from "@/lib/cost-engine/workload-cost";

const fullStackablePricing: MonthlyWorkloadPricing = {
  inputPricePerMillion: 2.0,
  outputPricePerMillion: 10.0,
  cachedInputPricePerMillion: 0.1,
  batchInputPricePerMillion: 1.0,
  batchOutputPricePerMillion: 5.0,
  batchCachedInputPricePerMillion: 0.05,
  batchStacksWithCaching: true,
};

describe("calculateMonthlyWorkloadCost", () => {
  it("matches calculateWorkloadCost identically for baseline standard pricing (0% caching, 0% batch)", () => {
    const workload = {
      requestsPerMonth: 100_000,
      inputTokensPerRequest: 1_500,
      outputTokensPerRequest: 300,
      cacheablePrefixShare: 0,
      batchEligibleShare: 0,
    };

    const baseline = calculateWorkloadCost({
      requestsPerMonth: workload.requestsPerMonth,
      inputTokensPerRequest: workload.inputTokensPerRequest,
      outputTokensPerRequest: workload.outputTokensPerRequest,
      rates: {
        inputPricePerMillion: fullStackablePricing.inputPricePerMillion,
        outputPricePerMillion: fullStackablePricing.outputPricePerMillion,
      },
    });

    const result = calculateMonthlyWorkloadCost({
      workload,
      pricing: fullStackablePricing,
    });

    expect(result.tokens.monthlyInputTokens).toBe(baseline.monthlyInputTokens);
    expect(result.tokens.monthlyOutputTokens).toBe(baseline.monthlyOutputTokens);
    expect(result.tokens.monthlyTotalTokens).toBe(baseline.monthlyTotalTokens);
    expect(result.costs.totalInputCost).toBeCloseTo(baseline.monthlyInputCost, 10);
    expect(result.costs.totalOutputCost).toBeCloseTo(baseline.monthlyOutputCost, 10);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(
      baseline.monthlyTotalCost,
      10
    );
    expect(result.metadata.batchApplied).toBe(false);
    expect(result.metadata.cachingApplied).toBe(false);
    expect(result.metadata.batchCachingStacked).toBe(false);
    expect(result.metadata.warnings).toEqual([]);
  });

  it("handles 100% synchronous caching with 0% batch", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 500,
        cacheablePrefixShare: 100,
        batchEligibleShare: 0,
      },
      pricing: fullStackablePricing,
    });

    expect(result.tokens.syncCachedInputTokens).toBe(1_000_000);
    expect(result.tokens.syncUncachedInputTokens).toBe(0);
    expect(result.tokens.batchCachedInputTokens).toBe(0);
    expect(result.tokens.batchUncachedInputTokens).toBe(0);
    expect(result.costs.syncCachedInputCost).toBeCloseTo(0.1, 10);
    expect(result.costs.syncOutputCost).toBeCloseTo(5.0, 10);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(5.1, 10);
    expect(result.metadata.cachingApplied).toBe(true);
    expect(result.metadata.batchApplied).toBe(false);
    expect(result.metadata.batchCachingStacked).toBe(false);
  });

  it("handles 100% batch with 0% caching", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 500,
        cacheablePrefixShare: 0,
        batchEligibleShare: 100,
      },
      pricing: fullStackablePricing,
    });

    expect(result.tokens.batchUncachedInputTokens).toBe(1_000_000);
    expect(result.tokens.batchOutputTokens).toBe(500_000);
    expect(result.tokens.syncUncachedInputTokens).toBe(0);
    expect(result.tokens.syncOutputTokens).toBe(0);
    expect(result.costs.batchUncachedInputCost).toBeCloseTo(1.0, 10);
    expect(result.costs.batchOutputCost).toBeCloseTo(2.5, 10);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(3.5, 10);
    expect(result.metadata.batchApplied).toBe(true);
    expect(result.metadata.cachingApplied).toBe(false);
  });

  it("stacks batch and caching with explicit batchCachedInputPricePerMillion without double-discounting", () => {
    // 1M input, 1M output; 50% batch (500k), 50% sync (500k); 60% cacheable
    // Sync: 300k cached @ $0.10 = $0.03, 200k uncached @ $2.00 = $0.40
    // Batch: 300k cached @ $0.05 = $0.015, 200k uncached @ $1.00 = $0.20
    // Output: 500k sync @ $10.00 = $5.00, 500k batch @ $5.00 = $2.50
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 60,
        batchEligibleShare: 50,
      },
      pricing: fullStackablePricing,
    });

    expect(result.tokens.syncCachedInputTokens).toBe(300_000);
    expect(result.tokens.syncUncachedInputTokens).toBe(200_000);
    expect(result.tokens.batchCachedInputTokens).toBe(300_000);
    expect(result.tokens.batchUncachedInputTokens).toBe(200_000);
    expect(result.costs.syncCachedInputCost).toBeCloseTo(0.03, 10);
    expect(result.costs.syncUncachedInputCost).toBeCloseTo(0.4, 10);
    expect(result.costs.batchCachedInputCost).toBeCloseTo(0.015, 10);
    expect(result.costs.batchUncachedInputCost).toBeCloseTo(0.2, 10);
    expect(result.costs.syncOutputCost).toBeCloseTo(5.0, 10);
    expect(result.costs.batchOutputCost).toBeCloseTo(2.5, 10);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(8.145, 10);
    expect(result.metadata.batchApplied).toBe(true);
    expect(result.metadata.cachingApplied).toBe(true);
    expect(result.metadata.batchCachingStacked).toBe(true);
    expect(result.metadata.warnings).toEqual([]);
  });

  it("does not invent a stacked rate when batchStacksWithCaching is true but batchCachedInputPricePerMillion is missing", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 0,
        cacheablePrefixShare: 60,
        batchEligibleShare: 50,
      },
      pricing: {
        ...fullStackablePricing,
        batchCachedInputPricePerMillion: undefined,
        batchStacksWithCaching: true,
      },
    });

    // Sync still caches (300k @ $0.10 = $0.03, 200k @ $2.00 = $0.40)
    // Batch does NOT stack (500k @ $1.00 = $0.50)
    expect(result.tokens.batchCachedInputTokens).toBe(0);
    expect(result.tokens.batchUncachedInputTokens).toBe(500_000);
    expect(result.costs.batchUncachedInputCost).toBeCloseTo(0.5, 10);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(0.93, 10);
    expect(result.metadata.batchCachingStacked).toBe(false);
    expect(result.metadata.warnings.map((w) => w.code)).toContain(
      "batch_cached_input_price_missing"
    );
  });

  it("never combines batch and caching discounts when batchStacksWithCaching is false", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 0,
        cacheablePrefixShare: 80,
        batchEligibleShare: 50,
      },
      pricing: {
        inputPricePerMillion: 0.33,
        outputPricePerMillion: 0.71,
        cachedInputPricePerMillion: 0.17,
        batchInputPricePerMillion: 0.165,
        batchOutputPricePerMillion: 0.355,
        batchStacksWithCaching: false,
      },
    });

    // Sync: 400k cached @ $0.17 = $0.068, 100k uncached @ $0.33 = $0.033
    // Batch: 500k uncached batch @ $0.165 = $0.0825 (no cache discount applied)
    expect(result.tokens.syncCachedInputTokens).toBe(400_000);
    expect(result.tokens.syncUncachedInputTokens).toBe(100_000);
    expect(result.tokens.batchCachedInputTokens).toBe(0);
    expect(result.tokens.batchUncachedInputTokens).toBe(500_000);
    expect(result.costs.totalInputCost).toBeCloseTo(0.1835, 10);
    expect(result.metadata.batchApplied).toBe(true);
    expect(result.metadata.cachingApplied).toBe(true);
    expect(result.metadata.batchCachingStacked).toBe(false);
    expect(result.metadata.warnings).toEqual([]);
  });

  it("treats undefined batchStacksWithCaching as unverified, does not stack, and emits warning", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 0,
        cacheablePrefixShare: 50,
        batchEligibleShare: 50,
      },
      pricing: {
        ...fullStackablePricing,
        batchStacksWithCaching: undefined,
      },
    });

    expect(result.tokens.batchCachedInputTokens).toBe(0);
    expect(result.tokens.batchUncachedInputTokens).toBe(500_000);
    expect(result.costs.batchUncachedInputCost).toBeCloseTo(0.5, 10);
    expect(result.metadata.batchCachingStacked).toBe(false);
    expect(result.metadata.warnings.map((w) => w.code)).toContain(
      "batch_caching_stacking_unverified"
    );
  });

  it("falls back to standard input pricing and warns when cachedInputPricePerMillion is missing", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 0,
        cacheablePrefixShare: 70,
        batchEligibleShare: 0,
      },
      pricing: {
        inputPricePerMillion: 0.15,
        outputPricePerMillion: 0.6,
      },
    });

    expect(result.tokens.syncCachedInputTokens).toBe(0);
    expect(result.tokens.syncUncachedInputTokens).toBe(1_000_000);
    expect(result.costs.syncUncachedInputCost).toBeCloseTo(0.15, 10);
    expect(result.metadata.cachingApplied).toBe(false);
    expect(result.metadata.warnings.map((w) => w.code)).toContain(
      "cached_input_price_missing"
    );
  });

  it("falls back independently when batch input or batch output rates are missing", () => {
    const missingBatchInput = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 50,
      },
      pricing: {
        inputPricePerMillion: 2.0,
        outputPricePerMillion: 10.0,
        batchOutputPricePerMillion: 5.0,
      },
    });

    expect(missingBatchInput.costs.totalInputCost).toBeCloseTo(2.0, 10);
    expect(missingBatchInput.costs.totalOutputCost).toBeCloseTo(7.5, 10);
    expect(missingBatchInput.metadata.batchApplied).toBe(true);
    expect(missingBatchInput.metadata.warnings.map((w) => w.code)).toEqual([
      "batch_input_price_missing",
    ]);

    const missingBatchOutput = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 50,
      },
      pricing: {
        inputPricePerMillion: 2.0,
        outputPricePerMillion: 10.0,
        batchInputPricePerMillion: 1.0,
      },
    });

    expect(missingBatchOutput.costs.totalInputCost).toBeCloseTo(1.5, 10);
    expect(missingBatchOutput.costs.totalOutputCost).toBeCloseTo(10.0, 10);
    expect(missingBatchOutput.metadata.batchApplied).toBe(true);
    expect(missingBatchOutput.metadata.warnings.map((w) => w.code)).toEqual([
      "batch_output_price_missing",
    ]);
  });

  it.each([
    { req: 1, inTok: 1, outTok: 1, cache: 33.33, batch: 33.33 },
    { req: 37, inTok: 1_001, outTok: 503, cache: 66.67, batch: 25.5 },
    { req: 12_345, inTok: 789, outTok: 456, cache: 12.345, batch: 87.654 },
    { req: 100_000, inTok: 2_500, outTok: 750, cache: 100, batch: 100 },
    { req: 100_000, inTok: 2_500, outTok: 750, cache: 0, batch: 100 },
    { req: 100_000, inTok: 2_500, outTok: 750, cache: 100, batch: 0 },
  ])(
    "conserves exact token totals across all buckets (req=$req, in=$inTok, out=$outTok, cache=$cache%, batch=$batch%)",
    ({ req, inTok, outTok, cache, batch }) => {
      const result = calculateMonthlyWorkloadCost({
        workload: {
          requestsPerMonth: req,
          inputTokensPerRequest: inTok,
          outputTokensPerRequest: outTok,
          cacheablePrefixShare: cache,
          batchEligibleShare: batch,
        },
        pricing: fullStackablePricing,
      });

      const inputBucketSum =
        result.tokens.syncUncachedInputTokens +
        result.tokens.syncCachedInputTokens +
        result.tokens.batchUncachedInputTokens +
        result.tokens.batchCachedInputTokens;
      const outputBucketSum =
        result.tokens.syncOutputTokens + result.tokens.batchOutputTokens;

      expect(inputBucketSum).toBe(result.tokens.monthlyInputTokens);
      expect(outputBucketSum).toBe(result.tokens.monthlyOutputTokens);
      expect(inputBucketSum + outputBucketSum).toBe(
        result.tokens.monthlyTotalTokens
      );

      const componentCostSum =
        result.costs.syncUncachedInputCost +
        result.costs.syncCachedInputCost +
        result.costs.batchUncachedInputCost +
        result.costs.batchCachedInputCost +
        result.costs.syncOutputCost +
        result.costs.batchOutputCost;
      expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(
        componentCostSum,
        12
      );
    }
  );

  it("handles zero-token workloads without emitting irrelevant missing-price warnings", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 0,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 500,
        cacheablePrefixShare: 50,
        batchEligibleShare: 50,
      },
      pricing: {
        inputPricePerMillion: 2.0,
        outputPricePerMillion: 10.0,
      },
    });

    expect(result.tokens.monthlyTotalTokens).toBe(0);
    expect(result.costs.totalKnownMonthlyCost).toBe(0);
    expect(result.metadata.batchApplied).toBe(false);
    expect(result.metadata.cachingApplied).toBe(false);
    expect(result.metadata.batchCachingStacked).toBe(false);
    expect(result.metadata.warnings).toEqual([]);
  });

  it("does not emit synchronous cached-input warning at 100% batch when cachedInputPricePerMillion is missing", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 500,
        cacheablePrefixShare: 60,
        batchEligibleShare: 100,
      },
      pricing: {
        inputPricePerMillion: 2.0,
        outputPricePerMillion: 10.0,
        batchInputPricePerMillion: 1.0,
        batchOutputPricePerMillion: 5.0,
        batchStacksWithCaching: false,
      },
    });

    expect(result.tokens.syncUncachedInputTokens).toBe(0);
    expect(result.tokens.syncCachedInputTokens).toBe(0);
    expect(result.tokens.batchUncachedInputTokens).toBe(1_000_000);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(3.5, 10);
    expect(result.metadata.warnings).toEqual([]);
  });

  it("falls back to standard input pricing and does not invent a batch uncached rate when batchInputPricePerMillion is missing", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 50,
        batchEligibleShare: 50,
      },
      pricing: {
        inputPricePerMillion: 2.0,
        outputPricePerMillion: 10.0,
        cachedInputPricePerMillion: 0.1,
        batchOutputPricePerMillion: 5.0,
        batchCachedInputPricePerMillion: 0.05,
        batchStacksWithCaching: true,
      },
    });

    // Sync input: 250k cached @ $0.10 = $0.025, 250k uncached @ $2.00 = $0.50
    // Batch input: missing batchInputPricePerMillion -> 500k @ standard $2.00 = $1.00 (no invented rate, no stacking)
    // Output: 500k sync @ $10.00 = $5.00, 500k batch @ $5.00 = $2.50
    expect(result.tokens.batchCachedInputTokens).toBe(0);
    expect(result.tokens.batchUncachedInputTokens).toBe(500_000);
    expect(result.costs.batchUncachedInputCost).toBeCloseTo(1.0, 10);
    expect(result.costs.totalInputCost).toBeCloseTo(1.525, 10);
    expect(result.costs.totalOutputCost).toBeCloseTo(7.5, 10);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(9.025, 10);
    expect(result.metadata.batchCachingStacked).toBe(false);
    expect(result.metadata.warnings.map((w) => w.code)).toEqual([
      "batch_input_price_missing",
    ]);
  });

  it("rejects invalid percentages, fractional/negative token counts, and negative/non-finite prices with RangeError", () => {
    for (const badPercent of [-1, 101, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() =>
        calculateMonthlyWorkloadCost({
          workload: {
            requestsPerMonth: 1_000,
            inputTokensPerRequest: 100,
            outputTokensPerRequest: 50,
            cacheablePrefixShare: badPercent,
            batchEligibleShare: 0,
          },
          pricing: fullStackablePricing,
        })
      ).toThrow(RangeError);
    }

    for (const badCount of [-1, 10.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() =>
        calculateMonthlyWorkloadCost({
          workload: {
            requestsPerMonth: badCount,
            inputTokensPerRequest: 100,
            outputTokensPerRequest: 50,
            cacheablePrefixShare: 0,
            batchEligibleShare: 0,
          },
          pricing: fullStackablePricing,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateMonthlyWorkloadCost({
          workload: {
            requestsPerMonth: 1_000,
            inputTokensPerRequest: badCount,
            outputTokensPerRequest: 50,
            cacheablePrefixShare: 0,
            batchEligibleShare: 0,
          },
          pricing: fullStackablePricing,
        })
      ).toThrow(RangeError);
    }

    for (const badPrice of [-0.01, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(() =>
        calculateMonthlyWorkloadCost({
          workload: {
            requestsPerMonth: 1_000,
            inputTokensPerRequest: 100,
            outputTokensPerRequest: 50,
            cacheablePrefixShare: 50,
            batchEligibleShare: 50,
          },
          pricing: {
            ...fullStackablePricing,
            inputPricePerMillion: badPrice,
          },
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateMonthlyWorkloadCost({
          workload: {
            requestsPerMonth: 1_000,
            inputTokensPerRequest: 100,
            outputTokensPerRequest: 50,
            cacheablePrefixShare: 50,
            batchEligibleShare: 50,
          },
          pricing: {
            ...fullStackablePricing,
            cachedInputPricePerMillion: badPrice,
          },
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateMonthlyWorkloadCost({
          workload: {
            requestsPerMonth: 1_000,
            inputTokensPerRequest: 100,
            outputTokensPerRequest: 50,
            cacheablePrefixShare: 50,
            batchEligibleShare: 50,
          },
          pricing: {
            ...fullStackablePricing,
            batchCachedInputPricePerMillion: badPrice,
          },
        })
      ).toThrow(RangeError);
    }
  });

  it("handles large safe-integer workloads and rejects unsafe integer overflows", () => {
    // 100B input tokens (1e11) is safely allocatable at 50% (1e11 * 50 = 5e12 < 9e15)
    const largeSafe = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 100_000_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 100,
        cacheablePrefixShare: 50,
        batchEligibleShare: 50,
      },
      pricing: fullStackablePricing,
    });

    expect(largeSafe.tokens.monthlyInputTokens).toBe(100_000_000_000);
    expect(largeSafe.tokens.monthlyOutputTokens).toBe(10_000_000_000);
    expect(largeSafe.costs.totalKnownMonthlyCost).toBeGreaterThan(0);

    // Unsafe monthly multiplication (1e16 > MAX_SAFE_INTEGER)
    expect(() =>
      calculateMonthlyWorkloadCost({
        workload: {
          requestsPerMonth: 10_000_000_000,
          inputTokensPerRequest: 1_000_000,
          outputTokensPerRequest: 0,
          cacheablePrefixShare: 0,
          batchEligibleShare: 0,
        },
        pricing: fullStackablePricing,
      })
    ).toThrow(RangeError);

    // Unsafe intermediate allocation (5e15 * 50 > MAX_SAFE_INTEGER)
    expect(() =>
      calculateMonthlyWorkloadCost({
        workload: {
          requestsPerMonth: 5_000_000_000,
          inputTokensPerRequest: 1_000_000,
          outputTokensPerRequest: 0,
          cacheablePrefixShare: 50,
          batchEligibleShare: 0,
        },
        pricing: fullStackablePricing,
      })
    ).toThrow(RangeError);
  });
});

describe("calculateMonthlyWorkloadCost — long-context integration", () => {
  const pricingWithFullLongContext: MonthlyWorkloadPricing = {
    inputPricePerMillion: 0.1,
    outputPricePerMillion: 0.5,
    cachedInputPricePerMillion: 0.01,
    batchInputPricePerMillion: 0.05,
    batchOutputPricePerMillion: 0.25,
    batchCachedInputPricePerMillion: 0.005,
    batchStacksWithCaching: true,
    longContextPricing: {
      thresholdInputTokens: 100_000,
      rates: {
        inputPricePerMillion: 0.5,
        outputPricePerMillion: 2.5,
        cachedInputPricePerMillion: 0.05,
      },
      cacheWritePrices: [
        { durationMinutes: 5, pricePerMillion: 0.625 },
        { durationMinutes: 60, pricePerMillion: 1.0 },
      ],
      batchInputPricePerMillion: 0.25,
      batchOutputPricePerMillion: 1.25,
    },
  };

  it("preserves standard behavior and reports null threshold when no longContextPricing is configured", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 500_000,
        outputTokensPerRequest: 10_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: fullStackablePricing,
    });

    expect(result.metadata.appliedContextTier).toBe("standard");
    expect(result.metadata.isLongContextTriggered).toBe(false);
    expect(result.metadata.longContextThresholdInputTokens).toBeNull();
    expect(result.costs.totalInputCost).toBeCloseTo(10.0, 10);
    expect(result.costs.totalOutputCost).toBeCloseTo(1.0, 10);
  });

  it("uses standard pricing below and exactly at the per-request threshold (even when monthly tokens exceed threshold)", () => {
    const belowThreshold = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000, // 50M monthly tokens > 100k, but per-request is 50k <= 100k
        inputTokensPerRequest: 50_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: pricingWithFullLongContext,
    });

    const atThreshold = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 100_000,
        outputTokensPerRequest: 10_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: pricingWithFullLongContext,
    });

    expect(belowThreshold.metadata.appliedContextTier).toBe("standard");
    expect(belowThreshold.metadata.isLongContextTriggered).toBe(false);
    expect(belowThreshold.metadata.longContextThresholdInputTokens).toBe(100_000);
    expect(belowThreshold.costs.totalInputCost).toBeCloseTo(5.0, 10);

    expect(atThreshold.metadata.appliedContextTier).toBe("standard");
    expect(atThreshold.metadata.isLongContextTriggered).toBe(false);
    expect(atThreshold.costs.totalInputCost).toBeCloseTo(0.1, 10);
    expect(atThreshold.costs.totalOutputCost).toBeCloseTo(0.05, 10);
  });

  it("triggers long-context pricing for the entire monthly workload at one token above threshold", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 100_001,
        outputTokensPerRequest: 10_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: pricingWithFullLongContext,
    });

    // 1,000,010 input @ $0.50/M = $0.500005; 100,000 output @ $2.50/M = $0.25
    expect(result.metadata.appliedContextTier).toBe("long_context");
    expect(result.metadata.isLongContextTriggered).toBe(true);
    expect(result.metadata.longContextThresholdInputTokens).toBe(100_000);
    expect(result.costs.totalInputCost).toBeCloseTo(0.500005, 12);
    expect(result.costs.totalOutputCost).toBeCloseTo(0.25, 12);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(0.750005, 12);
  });

  it("applies long-context cached-input pricing and never leaks short-context cached rate when missing", () => {
    const withLongContextCache = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 200_000, // 2M total
        outputTokensPerRequest: 0,
        cacheablePrefixShare: 50,
        batchEligibleShare: 0,
      },
      pricing: pricingWithFullLongContext,
    });

    // 1M cached @ $0.05 + 1M uncached @ $0.50 = $0.55
    expect(withLongContextCache.costs.syncCachedInputCost).toBeCloseTo(0.05, 10);
    expect(withLongContextCache.costs.syncUncachedInputCost).toBeCloseTo(0.5, 10);
    expect(withLongContextCache.metadata.cachingApplied).toBe(true);
    expect(withLongContextCache.metadata.warnings).toEqual([]);

    // Remove long-context cachedInputPricePerMillion while keeping short-context $0.01
    const withoutLongContextCache = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 200_000,
        outputTokensPerRequest: 0,
        cacheablePrefixShare: 50,
        batchEligibleShare: 0,
      },
      pricing: {
        ...pricingWithFullLongContext,
        longContextPricing: {
          ...pricingWithFullLongContext.longContextPricing!,
          rates: {
            inputPricePerMillion: 0.5,
            outputPricePerMillion: 2.5,
          },
        },
      },
    });

    // Must price all 2M at long-context standard $0.50 = $1.00 (never short-context $0.01)
    expect(withoutLongContextCache.tokens.syncCachedInputTokens).toBe(0);
    expect(withoutLongContextCache.tokens.syncUncachedInputTokens).toBe(2_000_000);
    expect(withoutLongContextCache.costs.totalInputCost).toBeCloseTo(1.0, 10);
    expect(withoutLongContextCache.metadata.cachingApplied).toBe(false);
    expect(withoutLongContextCache.metadata.warnings.map((w) => w.code)).toEqual([
      "long_context_cached_input_price_missing",
    ]);
  });

  it("applies long-context batch rates and handles missing long-context batch rates without leaking short-context batch rates", () => {
    const withLongContextBatch = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 200_000, // 2M
        outputTokensPerRequest: 100_000, // 1M
        cacheablePrefixShare: 0,
        batchEligibleShare: 50,
      },
      pricing: pricingWithFullLongContext,
    });

    // Input: 1M sync @ $0.50 + 1M batch @ $0.25 = $0.75
    // Output: 500k sync @ $2.50 ($1.25) + 500k batch @ $1.25 ($0.625) = $1.875
    expect(withLongContextBatch.costs.totalInputCost).toBeCloseTo(0.75, 10);
    expect(withLongContextBatch.costs.totalOutputCost).toBeCloseTo(1.875, 10);
    expect(withLongContextBatch.metadata.batchApplied).toBe(true);
    expect(withLongContextBatch.metadata.warnings).toEqual([]);

    // Missing long-context batch input rate (short-context $0.05 must NOT leak)
    const missingBatchInput = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 200_000,
        outputTokensPerRequest: 100_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 50,
      },
      pricing: {
        ...pricingWithFullLongContext,
        longContextPricing: {
          ...pricingWithFullLongContext.longContextPricing!,
          batchInputPricePerMillion: undefined,
        },
      },
    });

    expect(missingBatchInput.costs.totalInputCost).toBeCloseTo(1.0, 10); // 2M @ $0.50
    expect(missingBatchInput.costs.totalOutputCost).toBeCloseTo(1.875, 10);
    expect(missingBatchInput.metadata.warnings.map((w) => w.code)).toEqual([
      "long_context_batch_input_price_missing",
    ]);

    // Missing long-context batch output rate (short-context $0.25 must NOT leak)
    const missingBatchOutput = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 200_000,
        outputTokensPerRequest: 100_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 50,
      },
      pricing: {
        ...pricingWithFullLongContext,
        longContextPricing: {
          ...pricingWithFullLongContext.longContextPricing!,
          batchOutputPricePerMillion: undefined,
        },
      },
    });

    expect(missingBatchOutput.costs.totalInputCost).toBeCloseTo(0.75, 10);
    expect(missingBatchOutput.costs.totalOutputCost).toBeCloseTo(2.5, 10); // 1M @ $2.50
    expect(missingBatchOutput.metadata.warnings.map((w) => w.code)).toEqual([
      "long_context_batch_output_price_missing",
    ]);

    // Missing both long-context batch rates (OpenAI >272k case)
    const missingBothBatch = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 200_000,
        outputTokensPerRequest: 100_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 50,
      },
      pricing: {
        ...pricingWithFullLongContext,
        longContextPricing: {
          ...pricingWithFullLongContext.longContextPricing!,
          batchInputPricePerMillion: undefined,
          batchOutputPricePerMillion: undefined,
        },
      },
    });

    expect(missingBothBatch.costs.totalInputCost).toBeCloseTo(1.0, 10);
    expect(missingBothBatch.costs.totalOutputCost).toBeCloseTo(2.5, 10);
    expect(missingBothBatch.metadata.batchApplied).toBe(false);
    expect(missingBothBatch.metadata.warnings.map((w) => w.code)).toEqual([
      "long_context_batch_input_price_missing",
      "long_context_batch_output_price_missing",
    ]);
  });

  it("never leaks short-context batchCachedInputPricePerMillion and handles batchStacksWithCaching true, false, and undefined in long-context", () => {
    const baseWorkload = {
      requestsPerMonth: 10,
      inputTokensPerRequest: 200_000, // 2M total: 1M sync, 1M batch
      outputTokensPerRequest: 0,
      cacheablePrefixShare: 50,
      batchEligibleShare: 50,
    };

    const stackingTrue = calculateMonthlyWorkloadCost({
      workload: baseWorkload,
      pricing: { ...pricingWithFullLongContext, batchStacksWithCaching: true },
    });

    const stackingFalse = calculateMonthlyWorkloadCost({
      workload: baseWorkload,
      pricing: { ...pricingWithFullLongContext, batchStacksWithCaching: false },
    });

    const stackingUndefined = calculateMonthlyWorkloadCost({
      workload: baseWorkload,
      pricing: {
        ...pricingWithFullLongContext,
        batchStacksWithCaching: undefined,
      },
    });

    // None may stack batch caching using short-context $0.005; all batch input pays $0.25/M
    for (const res of [stackingTrue, stackingFalse, stackingUndefined]) {
      expect(res.tokens.batchCachedInputTokens).toBe(0);
      expect(res.tokens.batchUncachedInputTokens).toBe(1_000_000);
      expect(res.costs.batchUncachedInputCost).toBeCloseTo(0.25, 10);
      expect(res.costs.syncCachedInputCost).toBeCloseTo(0.025, 10);
      expect(res.costs.syncUncachedInputCost).toBeCloseTo(0.25, 10);
      expect(res.costs.totalKnownMonthlyCost).toBeCloseTo(0.525, 10);
      expect(res.metadata.batchCachingStacked).toBe(false);
    }

    expect(stackingTrue.metadata.warnings.map((w) => w.code)).toEqual([
      "long_context_batch_cached_input_price_missing",
    ]);
    expect(stackingFalse.metadata.warnings).toEqual([]);
    expect(stackingUndefined.metadata.warnings.map((w) => w.code)).toEqual([
      "batch_caching_stacking_unverified",
    ]);
  });

  it.each([
    { inTok: 99_999, expectedTier: "standard" as const },
    { inTok: 100_000, expectedTier: "standard" as const },
    { inTok: 100_001, expectedTier: "long_context" as const },
    { inTok: 333_333, expectedTier: "long_context" as const },
  ])(
    "preserves token conservation and total-cost component sum invariant for inTok=$inTok ($expectedTier)",
    ({ inTok, expectedTier }) => {
      const result = calculateMonthlyWorkloadCost({
        workload: {
          requestsPerMonth: 13,
          inputTokensPerRequest: inTok,
          outputTokensPerRequest: 7_777,
          cacheablePrefixShare: 33.33,
          batchEligibleShare: 41.7,
        },
        pricing: pricingWithFullLongContext,
      });

      expect(result.metadata.appliedContextTier).toBe(expectedTier);

      const inputSum =
        result.tokens.syncUncachedInputTokens +
        result.tokens.syncCachedInputTokens +
        result.tokens.batchUncachedInputTokens +
        result.tokens.batchCachedInputTokens;
      const outputSum =
        result.tokens.syncOutputTokens + result.tokens.batchOutputTokens;

      expect(inputSum).toBe(result.tokens.monthlyInputTokens);
      expect(outputSum).toBe(result.tokens.monthlyOutputTokens);
      expect(inputSum + outputSum).toBe(result.tokens.monthlyTotalTokens);

      const componentCostSum =
        result.costs.syncUncachedInputCost +
        result.costs.syncCachedInputCost +
        result.costs.batchUncachedInputCost +
        result.costs.batchCachedInputCost +
        result.costs.syncOutputCost +
        result.costs.batchOutputCost;
      expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(
        componentCostSum,
        12
      );
    }
  );

  it("rejects invalid long-context thresholds and rates even when request is below threshold", () => {
    const smallWorkload = {
      requestsPerMonth: 10,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 500,
      cacheablePrefixShare: 0,
      batchEligibleShare: 0,
    };

    expect(() =>
      calculateMonthlyWorkloadCost({
        workload: smallWorkload,
        pricing: {
          ...pricingWithFullLongContext,
          longContextPricing: {
            ...pricingWithFullLongContext.longContextPricing!,
            thresholdInputTokens: 0,
          },
        },
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateMonthlyWorkloadCost({
        workload: smallWorkload,
        pricing: {
          ...pricingWithFullLongContext,
          longContextPricing: {
            ...pricingWithFullLongContext.longContextPricing!,
            rates: {
              inputPricePerMillion: 0.5,
              outputPricePerMillion: 2.5,
              cachedInputPricePerMillion: -0.01,
            },
          },
        },
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateMonthlyWorkloadCost({
        workload: smallWorkload,
        pricing: {
          ...pricingWithFullLongContext,
          longContextPricing: {
            ...pricingWithFullLongContext.longContextPricing!,
            batchInputPricePerMillion: Number.NaN,
          },
        },
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateMonthlyWorkloadCost({
        workload: smallWorkload,
        pricing: {
          ...pricingWithFullLongContext,
          longContextPricing: {
            ...pricingWithFullLongContext.longContextPricing!,
            cacheWritePrices: [{ durationMinutes: 0, pricePerMillion: 1.0 }],
          },
        },
      })
    ).toThrow(RangeError);
  });
});

describe("calculateMonthlyWorkloadCost — time-dependent pricing integration", () => {
  const deepSeekPricing: MonthlyWorkloadPricing = {
    inputPricePerMillion: 0.3,
    outputPricePerMillion: 1.2,
    cachedInputPricePerMillion: 0.006,
    timeDependentSchedule: {
      timezone: "UTC",
      peakPeriods: [
        {
          daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"],
          startTime: "01:00",
          endTime: "04:00",
        },
        {
          daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"],
          startTime: "06:00",
          endTime: "10:00",
        },
      ],
      peakRates: {
        inputPricePerMillion: 0.3,
        outputPricePerMillion: 1.2,
        cachedInputPricePerMillion: 0.006,
      },
      offPeakRates: {
        inputPricePerMillion: 0.15,
        outputPricePerMillion: 0.6,
        cachedInputPricePerMillion: 0.003,
      },
      holidayExclusionPolicy: {
        calendar: "cn_public_holidays",
        excludePeakOnHolidays: true,
      },
    },
  };

  const noHolidaySchedulePricing: MonthlyWorkloadPricing = {
    ...deepSeekPricing,
    timeDependentSchedule: {
      ...deepSeekPricing.timeDependentSchedule!,
      holidayExclusionPolicy: {
        calendar: "none",
        excludePeakOnHolidays: false,
      },
    },
  };

  it("preserves existing behavior unchanged when no timeDependentSchedule exists", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 500,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: fullStackablePricing,
    });

    expect(result.metadata.timeDependentApplied).toBe(false);
    expect(result.metadata.peakTrafficShare).toBeNull();
    expect(result.metadata.peakTrafficShareAdjustedForHolidays).toBeNull();
    expect(result.metadata.peakRequests).toBeNull();
    expect(result.metadata.offPeakRequests).toBeNull();
    expect(result.metadata.holidayStatus).toBe("not_applicable");
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(7.0, 10);
  });

  it("uses standard baseline and emits warning when schedule exists but peakTrafficShare is absent", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: deepSeekPricing,
    });

    // Standard fallback: 1M input @ $0.30 + 1M output @ $1.20 = $1.50
    expect(result.metadata.timeDependentApplied).toBe(false);
    expect(result.metadata.peakTrafficShare).toBeNull();
    expect(result.metadata.peakTrafficShareAdjustedForHolidays).toBeNull();
    expect(result.metadata.peakRequests).toBeNull();
    expect(result.metadata.offPeakRequests).toBeNull();
    expect(result.metadata.holidayStatus).toBe("unknown");
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(1.5, 10);
    expect(result.metadata.warnings.map((w) => w.code)).toContain(
      "time_dependent_traffic_share_missing"
    );
  });

  it("applies peak and off-peak rates directly when holiday exclusion is disabled (Case A)", () => {
    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: noHolidaySchedulePricing,
      options: { peakTrafficShare: 40 },
    });

    // Peak 400 reqs @ ($0.30 / $1.20) = $0.60; Off-peak 600 reqs @ ($0.15 / $0.60) = $0.45
    expect(result.metadata.timeDependentApplied).toBe(true);
    expect(result.metadata.holidayStatus).toBe("not_applicable");
    expect(result.metadata.peakTrafficShareAdjustedForHolidays).toBeNull();
    expect(result.metadata.peakRequests).toBe(400);
    expect(result.metadata.offPeakRequests).toBe(600);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(1.05, 10);
    expect(result.metadata.warnings).toEqual([]);
  });

  it("calculates 0%, 100%, and intermediate peakTrafficShare when holiday exclusion is enabled and explicitly adjusted (Case B)", () => {
    const zeroPeak = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: deepSeekPricing,
      options: {
        peakTrafficShare: 0,
        peakTrafficShareAdjustedForHolidays: true,
      },
    });

    expect(zeroPeak.metadata.timeDependentApplied).toBe(true);
    expect(zeroPeak.metadata.peakTrafficShareAdjustedForHolidays).toBe(true);
    expect(zeroPeak.metadata.peakRequests).toBe(0);
    expect(zeroPeak.metadata.offPeakRequests).toBe(1_000);
    expect(zeroPeak.costs.totalKnownMonthlyCost).toBeCloseTo(0.75, 10);
    expect(zeroPeak.metadata.warnings).toEqual([]);

    const fullPeak = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: deepSeekPricing,
      options: {
        peakTrafficShare: 100,
        peakTrafficShareAdjustedForHolidays: true,
      },
    });

    expect(fullPeak.metadata.timeDependentApplied).toBe(true);
    expect(fullPeak.metadata.peakTrafficShareAdjustedForHolidays).toBe(true);
    expect(fullPeak.metadata.peakRequests).toBe(1_000);
    expect(fullPeak.metadata.offPeakRequests).toBe(0);
    expect(fullPeak.costs.totalKnownMonthlyCost).toBeCloseTo(1.5, 10);
    expect(fullPeak.metadata.warnings).toEqual([]);

    // Deterministic floor: 33.3% of 101 requests -> 33 peak, 68 off-peak
    const partialPeak = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 101,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 500,
        cacheablePrefixShare: 50,
        batchEligibleShare: 0,
      },
      pricing: deepSeekPricing,
      options: {
        peakTrafficShare: 33.3,
        peakTrafficShareAdjustedForHolidays: true,
      },
    });

    expect(partialPeak.metadata.peakRequests).toBe(33);
    expect(partialPeak.metadata.offPeakRequests).toBe(68);
    expect(partialPeak.metadata.peakInputTokens).toBe(33_000);
    expect(partialPeak.metadata.offPeakInputTokens).toBe(68_000);
    expect(partialPeak.metadata.peakOutputTokens).toBe(16_500);
    expect(partialPeak.metadata.offPeakOutputTokens).toBe(34_000);
    expect(partialPeak.metadata.timeDependentApplied).toBe(true);
    expect(partialPeak.metadata.peakTrafficShareAdjustedForHolidays).toBe(true);
    expect(partialPeak.metadata.holidayStatus).toBe("non_holiday");
  });

  it("falls back peak traffic to standard rates and warns when holiday exclusion is enabled and adjustment is false or omitted (Case C)", () => {
    const pricingWithDistinctFallback: MonthlyWorkloadPricing = {
      ...deepSeekPricing,
      inputPricePerMillion: 0.25,
      outputPricePerMillion: 1.0,
    };

    const omittedAdjustment = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: pricingWithDistinctFallback,
      options: { peakTrafficShare: 40 },
    });

    const explicitFalse = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: pricingWithDistinctFallback,
      options: {
        peakTrafficShare: 40,
        peakTrafficShareAdjustedForHolidays: false,
      },
    });

    // Peak 400 reqs fall back to standard ($0.25 / $1.00) = $0.50
    // Off-peak 600 reqs use off-peak ($0.15 / $0.60) = $0.45 -> $0.95 total
    for (const res of [omittedAdjustment, explicitFalse]) {
      expect(res.metadata.holidayStatus).toBe("unknown");
      expect(res.metadata.timeDependentApplied).toBe(true);
      expect(res.costs.totalKnownMonthlyCost).toBeCloseTo(0.95, 10);
      expect(res.metadata.warnings.map((w) => w.code)).toContain(
        "time_dependent_holiday_status_unknown"
      );
    }

    expect(omittedAdjustment.metadata.peakTrafficShareAdjustedForHolidays).toBeNull();
    expect(explicitFalse.metadata.peakTrafficShareAdjustedForHolidays).toBe(false);
  });

  it("never classifies an entire month using a synthetic date (100% unadjusted peak falls back cleanly with timeDependentApplied=false)", () => {
    // Regression: neither single nor multiple holidays can flip/ignore an entire month via synthetic dates;
    // unadjusted 100% peak falls back strictly to standard rates without applying peak or off-peak rates.
    const pricingWithDistinctFallback: MonthlyWorkloadPricing = {
      ...deepSeekPricing,
      inputPricePerMillion: 0.25,
      outputPricePerMillion: 1.0,
    };

    const result = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 1_000,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: pricingWithDistinctFallback,
      options: {
        peakTrafficShare: 100,
        peakTrafficShareAdjustedForHolidays: false,
      },
    });

    expect(result.metadata.holidayStatus).toBe("unknown");
    expect(result.metadata.timeDependentApplied).toBe(false);
    expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(1.25, 10); // 1M @ $0.25 + 1M @ $1.00
    expect(result.metadata.warnings.map((w) => w.code)).toContain(
      "time_dependent_holiday_status_unknown"
    );
  });

  it("composes long-context and holiday-exclusion schedules without leaking short-context rates", () => {
    const combinedPricing: MonthlyWorkloadPricing = {
      ...deepSeekPricing,
      longContextPricing: {
        thresholdInputTokens: 100_000,
        rates: {
          inputPricePerMillion: 2.0,
          outputPricePerMillion: 8.0,
          cachedInputPricePerMillion: 0.2,
        },
      },
    };

    const unadjustedLongContext = calculateMonthlyWorkloadCost({
      workload: {
        requestsPerMonth: 10,
        inputTokensPerRequest: 200_000, // > 100k -> 2M total
        outputTokensPerRequest: 10_000, // 100k total
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
      pricing: combinedPricing,
      options: { peakTrafficShare: 40 },
    });

    // Must use long-context rates ($2.00 / $8.00) for BOTH peak & off-peak (never $0.30 / $0.15)
    expect(unadjustedLongContext.metadata.appliedContextTier).toBe("long_context");
    expect(unadjustedLongContext.metadata.isLongContextTriggered).toBe(true);
    expect(unadjustedLongContext.metadata.timeDependentApplied).toBe(false);
    expect(unadjustedLongContext.metadata.holidayStatus).toBe("unknown");
    expect(unadjustedLongContext.metadata.peakRequests).toBe(4);
    expect(unadjustedLongContext.metadata.offPeakRequests).toBe(6);
    expect(unadjustedLongContext.costs.totalInputCost).toBeCloseTo(4.0, 10);
    expect(unadjustedLongContext.costs.totalOutputCost).toBeCloseTo(0.8, 10);
    expect(unadjustedLongContext.costs.totalKnownMonthlyCost).toBeCloseTo(4.8, 10);
    expect(unadjustedLongContext.metadata.warnings.map((w) => w.code)).toContain(
      "long_context_time_dependent_rates_unavailable"
    );
    expect(unadjustedLongContext.metadata.warnings.map((w) => w.code)).toContain(
      "time_dependent_holiday_status_unknown"
    );
  });

  it.each([
    { req: 17, inTok: 1_003, outTok: 509, peak: 33.33, cache: 40, adjusted: true },
    { req: 1_000, inTok: 777, outTok: 333, peak: 50, cache: 66.67, adjusted: false },
    { req: 99, inTok: 1_500, outTok: 250, peak: 0, cache: 25, adjusted: true },
    { req: 99, inTok: 1_500, outTok: 250, peak: 100, cache: 75, adjusted: true },
  ])(
    "conserves requests, tokens, and total-cost component sum (req=$req, peak=$peak%, cache=$cache%, adjusted=$adjusted)",
    ({ req, inTok, outTok, peak, cache, adjusted }) => {
      const result = calculateMonthlyWorkloadCost({
        workload: {
          requestsPerMonth: req,
          inputTokensPerRequest: inTok,
          outputTokensPerRequest: outTok,
          cacheablePrefixShare: cache,
          batchEligibleShare: 0,
        },
        pricing: deepSeekPricing,
        options: {
          peakTrafficShare: peak,
          peakTrafficShareAdjustedForHolidays: adjusted,
        },
      });

      expect(
        (result.metadata.peakRequests ?? 0) +
          (result.metadata.offPeakRequests ?? 0)
      ).toBe(req);
      expect(
        (result.metadata.peakInputTokens ?? 0) +
          (result.metadata.offPeakInputTokens ?? 0)
      ).toBe(result.tokens.monthlyInputTokens);
      expect(
        (result.metadata.peakOutputTokens ?? 0) +
          (result.metadata.offPeakOutputTokens ?? 0)
      ).toBe(result.tokens.monthlyOutputTokens);

      const inputSum =
        result.tokens.syncUncachedInputTokens +
        result.tokens.syncCachedInputTokens +
        result.tokens.batchUncachedInputTokens +
        result.tokens.batchCachedInputTokens;
      const outputSum =
        result.tokens.syncOutputTokens + result.tokens.batchOutputTokens;

      expect(inputSum).toBe(result.tokens.monthlyInputTokens);
      expect(outputSum).toBe(result.tokens.monthlyOutputTokens);

      const componentSum =
        result.costs.syncUncachedInputCost +
        result.costs.syncCachedInputCost +
        result.costs.batchUncachedInputCost +
        result.costs.batchCachedInputCost +
        result.costs.syncOutputCost +
        result.costs.batchOutputCost;
      expect(result.costs.totalKnownMonthlyCost).toBeCloseTo(componentSum, 12);
    }
  );

  it("rejects invalid peakTrafficShare and invalid schedule rates/configs with RangeError", () => {
    for (const badShare of [-1, 100.1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() =>
        calculateMonthlyWorkloadCost({
          workload: {
            requestsPerMonth: 100,
            inputTokensPerRequest: 1_000,
            outputTokensPerRequest: 500,
            cacheablePrefixShare: 0,
            batchEligibleShare: 0,
          },
          pricing: deepSeekPricing,
          options: { peakTrafficShare: badShare },
        })
      ).toThrow(RangeError);
    }

    // Negative cached rate in peakRates
    expect(() =>
      calculateMonthlyWorkloadCost({
        workload: {
          requestsPerMonth: 100,
          inputTokensPerRequest: 1_000,
          outputTokensPerRequest: 500,
          cacheablePrefixShare: 0,
          batchEligibleShare: 0,
        },
        pricing: {
          ...deepSeekPricing,
          timeDependentSchedule: {
            ...deepSeekPricing.timeDependentSchedule!,
            peakRates: {
              inputPricePerMillion: 0.3,
              outputPricePerMillion: 1.2,
              cachedInputPricePerMillion: -0.001,
            },
          },
        },
        options: {
          peakTrafficShare: 50,
          peakTrafficShareAdjustedForHolidays: true,
        },
      })
    ).toThrow(RangeError);

    // Malformed schedule (overlapping peak periods) even when peakTrafficShare is omitted
    expect(() =>
      calculateMonthlyWorkloadCost({
        workload: {
          requestsPerMonth: 100,
          inputTokensPerRequest: 1_000,
          outputTokensPerRequest: 500,
          cacheablePrefixShare: 0,
          batchEligibleShare: 0,
        },
        pricing: {
          ...deepSeekPricing,
          timeDependentSchedule: {
            ...deepSeekPricing.timeDependentSchedule!,
            peakPeriods: [
              { daysOfWeek: ["monday"], startTime: "01:00", endTime: "05:00" },
              { daysOfWeek: ["monday"], startTime: "04:00", endTime: "08:00" },
            ],
          },
        },
      })
    ).toThrow(RangeError);
  });
});
