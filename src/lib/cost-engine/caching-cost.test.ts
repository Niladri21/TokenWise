import { describe, expect, it } from "vitest";
import { calculateCachingCost } from "@/lib/cost-engine/caching-cost";

const multiDurationWritePrices = [
  { durationMinutes: 5, pricePerMillion: 2.5 },
  { durationMinutes: 60, pricePerMillion: 4.0 },
];

describe("calculateCachingCost", () => {
  it("handles zero cacheable percentage without charging cache writes", () => {
    const result = calculateCachingCost({
      totalInputTokens: 1_000_000,
      cacheablePrefixShare: 0,
      inputPricePerMillion: 2.0,
      cachedInputPricePerMillion: 0.1,
      cacheWritePrices: multiDurationWritePrices,
      cacheWriteDurationMinutes: 5,
    });

    expect(result.cacheableInputTokens).toBe(0);
    expect(result.nonCacheableInputTokens).toBe(1_000_000);
    expect(result.cachedInputCost).toBe(0);
    expect(result.nonCacheableInputCost).toBeCloseTo(2.0, 10);
    expect(result.cacheWriteCost).toBe(0);
    expect(result.totalInputCost).toBeCloseTo(2.0, 10);
    expect(result.isCacheWriteSupported).toBe(true);
    expect(result.isCachingFullySupported).toBe(true);
  });

  it("handles 100% cacheable input", () => {
    const result = calculateCachingCost({
      totalInputTokens: 2_000_000,
      cacheablePrefixShare: 100,
      inputPricePerMillion: 2.0,
      cachedInputPricePerMillion: 0.1,
      cacheWritePrices: multiDurationWritePrices,
      cacheWriteDurationMinutes: 5,
    });

    expect(result.cacheableInputTokens).toBe(2_000_000);
    expect(result.nonCacheableInputTokens).toBe(0);
    expect(result.nonCacheableInputCost).toBe(0);
    expect(result.cachedInputCost).toBeCloseTo(0.2, 10);
    expect(result.cacheWriteCost).toBeCloseTo(5.0, 10);
    expect(result.totalInputCost).toBeCloseTo(5.2, 10);
    expect(result.isCacheWriteSupported).toBe(true);
    expect(result.isCachingFullySupported).toBe(true);
  });

  it("calculates partial cacheable input and total input cost accurately", () => {
    const result = calculateCachingCost({
      totalInputTokens: 1_000_000,
      cacheablePrefixShare: 60,
      inputPricePerMillion: 2.0,
      cachedInputPricePerMillion: 0.1,
      cacheWritePrices: multiDurationWritePrices,
      cacheWriteDurationMinutes: 5,
    });

    expect(result.cacheableInputTokens).toBe(600_000);
    expect(result.nonCacheableInputTokens).toBe(400_000);
    expect(result.cachedInputCost).toBeCloseTo(0.06, 10);
    expect(result.nonCacheableInputCost).toBeCloseTo(0.8, 10);
    expect(result.cacheWriteCost).toBeCloseTo(1.5, 10);
    expect(result.totalInputCost).toBeCloseTo(2.36, 10);
    expect(result.isCacheWriteSupported).toBe(true);
    expect(result.isCachingFullySupported).toBe(true);
  });

  it("handles fractional token allocation and remainder with full monetary precision", () => {
    const result = calculateCachingCost({
      totalInputTokens: 1_001,
      cacheablePrefixShare: 33.3,
      inputPricePerMillion: 2.0,
      cachedInputPricePerMillion: 0.1,
      cacheWritePrices: [{ durationMinutes: 5, pricePerMillion: 2.5 }],
      cacheWriteDurationMinutes: 5,
    });

    expect(result.cacheableInputTokens).toBe(333);
    expect(result.nonCacheableInputTokens).toBe(668);
    expect(result.cachedInputCost).toBeCloseTo(0.0000333, 12);
    expect(result.nonCacheableInputCost).toBeCloseTo(0.001336, 12);
    expect(result.cacheWriteCost).toBeCloseTo(0.0008325, 12);
    expect(result.totalInputCost).toBeCloseTo(0.0022018, 12);
  });

  it.each([
    { total: 0, share: 0 },
    { total: 0, share: 50 },
    { total: 1, share: 33.33 },
    { total: 7, share: 14.2857 },
    { total: 999, share: 66.666 },
    { total: 123_457, share: 12.345 },
    { total: 5_000_003, share: 99.99 },
    { total: 10_000_000, share: 100 },
  ])(
    "always preserves original token count for total=$total, share=$share%",
    ({ total, share }) => {
      const result = calculateCachingCost({
        totalInputTokens: total,
        cacheablePrefixShare: share,
        inputPricePerMillion: 2.0,
        cachedInputPricePerMillion: 0.1,
        cacheWritePrices: [{ durationMinutes: 5, pricePerMillion: 2.5 }],
        cacheWriteDurationMinutes: 5,
      });

      expect(Number.isInteger(result.cacheableInputTokens)).toBe(true);
      expect(Number.isInteger(result.nonCacheableInputTokens)).toBe(true);
      expect(result.cacheableInputTokens + result.nonCacheableInputTokens).toBe(
        total
      );
    }
  );

  it("falls back to standard pricing and marks unsupported when cached input pricing is missing", () => {
    const result = calculateCachingCost({
      totalInputTokens: 1_000_000,
      cacheablePrefixShare: 75,
      inputPricePerMillion: 0.15,
    });

    expect(result.cacheableInputTokens).toBe(750_000);
    expect(result.nonCacheableInputTokens).toBe(250_000);
    expect(result.cachedInputCost).toBe(0);
    expect(result.nonCacheableInputCost).toBeCloseTo(0.15, 10);
    expect(result.cacheWriteCost).toBeNull();
    expect(result.totalInputCost).toBeCloseTo(0.15, 10);
    expect(result.isCacheWriteSupported).toBe(false);
    expect(result.isCachingFullySupported).toBe(false);
  });

  it("does not assume cache writes are free when cache-write pricing is missing", () => {
    const result = calculateCachingCost({
      totalInputTokens: 1_000_000,
      cacheablePrefixShare: 50,
      inputPricePerMillion: 0.7,
      cachedInputPricePerMillion: 0.07,
    });

    expect(result.cacheableInputTokens).toBe(500_000);
    expect(result.nonCacheableInputTokens).toBe(500_000);
    expect(result.cachedInputCost).toBeCloseTo(0.035, 10);
    expect(result.nonCacheableInputCost).toBeCloseTo(0.35, 10);
    expect(result.cacheWriteCost).toBeNull();
    expect(result.totalInputCost).toBeCloseTo(0.385, 10);
    expect(result.isCacheWriteSupported).toBe(false);
    expect(result.isCachingFullySupported).toBe(false);
  });

  it("does not charge cache-write costs when there are zero cacheable tokens", () => {
    const zeroTotal = calculateCachingCost({
      totalInputTokens: 0,
      cacheablePrefixShare: 80,
      inputPricePerMillion: 2.0,
      cachedInputPricePerMillion: 0.1,
      cacheWritePrices: multiDurationWritePrices,
      cacheWriteDurationMinutes: 60,
    });

    const flooredToZero = calculateCachingCost({
      totalInputTokens: 1,
      cacheablePrefixShare: 10,
      inputPricePerMillion: 2.0,
      cachedInputPricePerMillion: 0.1,
      cacheWritePrices: multiDurationWritePrices,
      cacheWriteDurationMinutes: 60,
    });

    expect(zeroTotal.cacheableInputTokens).toBe(0);
    expect(zeroTotal.cacheWriteCost).toBe(0);
    expect(zeroTotal.totalInputCost).toBe(0);

    expect(flooredToZero.cacheableInputTokens).toBe(0);
    expect(flooredToZero.nonCacheableInputTokens).toBe(1);
    expect(flooredToZero.cacheWriteCost).toBe(0);
    expect(flooredToZero.cachedInputCost).toBe(0);
    expect(flooredToZero.nonCacheableInputCost).toBeCloseTo(0.000002, 12);
  });

  it.each([
    { durationMinutes: 5, expectedWriteCost: 1.25, expectedTotal: 2.3 },
    { durationMinutes: 60, expectedWriteCost: 2.0, expectedTotal: 3.05 },
  ])(
    "selects exact tier for durationMinutes=$durationMinutes across multiple cache-write durations",
    ({ durationMinutes, expectedWriteCost, expectedTotal }) => {
      const result = calculateCachingCost({
        totalInputTokens: 1_000_000,
        cacheablePrefixShare: 50,
        inputPricePerMillion: 2.0,
        cachedInputPricePerMillion: 0.1,
        cacheWritePrices: multiDurationWritePrices,
        cacheWriteDurationMinutes: durationMinutes,
      });

      expect(result.cacheWriteCost).toBeCloseTo(expectedWriteCost, 10);
      expect(result.totalInputCost).toBeCloseTo(expectedTotal, 10);
      expect(result.isCacheWriteSupported).toBe(true);
      expect(result.isCachingFullySupported).toBe(true);
    }
  );

  it("reports cache-write unsupported when requested duration is not in pricing tiers", () => {
    const result = calculateCachingCost({
      totalInputTokens: 1_000_000,
      cacheablePrefixShare: 50,
      inputPricePerMillion: 2.0,
      cachedInputPricePerMillion: 0.1,
      cacheWritePrices: multiDurationWritePrices,
      cacheWriteDurationMinutes: 30,
    });

    expect(result.cacheWriteCost).toBeNull();
    expect(result.isCacheWriteSupported).toBe(false);
    expect(result.isCachingFullySupported).toBe(false);
    expect(result.totalInputCost).toBeCloseTo(1.05, 10);
  });

  it.each([-0.1, -50, 100.1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid cacheable percentage: %s",
    (badPercent) => {
      expect(() =>
        calculateCachingCost({
          totalInputTokens: 1_000,
          cacheablePrefixShare: badPercent,
          inputPricePerMillion: 2.0,
          cachedInputPricePerMillion: 0.1,
        })
      ).toThrow(RangeError);
    }
  );

  it.each([-0.01, -10, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects negative or non-finite prices: %s",
    (badPrice) => {
      expect(() =>
        calculateCachingCost({
          totalInputTokens: 1_000,
          cacheablePrefixShare: 50,
          inputPricePerMillion: badPrice,
          cachedInputPricePerMillion: 0.1,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateCachingCost({
          totalInputTokens: 1_000,
          cacheablePrefixShare: 50,
          inputPricePerMillion: 2.0,
          cachedInputPricePerMillion: badPrice,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateCachingCost({
          totalInputTokens: 1_000,
          cacheablePrefixShare: 50,
          inputPricePerMillion: 2.0,
          cachedInputPricePerMillion: 0.1,
          cacheWritePrices: [{ durationMinutes: 5, pricePerMillion: badPrice }],
          cacheWriteDurationMinutes: 5,
        })
      ).toThrow(RangeError);
    }
  );

  it.each([-1, 10.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid token counts: %s",
    (badTokens) => {
      expect(() =>
        calculateCachingCost({
          totalInputTokens: badTokens,
          cacheablePrefixShare: 50,
          inputPricePerMillion: 2.0,
          cachedInputPricePerMillion: 0.1,
        })
      ).toThrow(RangeError);
    }
  );

  it.each([0, -5, 5.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid cache-write durations: %s",
    (badDuration) => {
      expect(() =>
        calculateCachingCost({
          totalInputTokens: 1_000,
          cacheablePrefixShare: 50,
          inputPricePerMillion: 2.0,
          cachedInputPricePerMillion: 0.1,
          cacheWritePrices: multiDurationWritePrices,
          cacheWriteDurationMinutes: badDuration,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateCachingCost({
          totalInputTokens: 1_000,
          cacheablePrefixShare: 50,
          inputPricePerMillion: 2.0,
          cachedInputPricePerMillion: 0.1,
          cacheWritePrices: [
            { durationMinutes: badDuration, pricePerMillion: 2.5 },
          ],
        })
      ).toThrow(RangeError);
    }
  );

  it("rejects duplicate cache-write durations in pricing tiers", () => {
    expect(() =>
      calculateCachingCost({
        totalInputTokens: 1_000,
        cacheablePrefixShare: 50,
        inputPricePerMillion: 2.0,
        cachedInputPricePerMillion: 0.1,
        cacheWritePrices: [
          { durationMinutes: 5, pricePerMillion: 2.5 },
          { durationMinutes: 5, pricePerMillion: 3.0 },
        ],
        cacheWriteDurationMinutes: 5,
      })
    ).toThrow(RangeError);
  });

  it("rejects unsafe intermediate token allocation while allowing 0% with large safe token counts", () => {
    // 5e15 * 50 = 2.5e17 exceeds Number.MAX_SAFE_INTEGER
    expect(() =>
      calculateCachingCost({
        totalInputTokens: 5_000_000_000_000_000,
        cacheablePrefixShare: 50,
        inputPricePerMillion: 2.0,
        cachedInputPricePerMillion: 0.1,
      })
    ).toThrow(RangeError);

    // 0% short-circuits without multiplication and works for MAX_SAFE_INTEGER
    const zeroPercentLarge = calculateCachingCost({
      totalInputTokens: Number.MAX_SAFE_INTEGER,
      cacheablePrefixShare: 0,
      inputPricePerMillion: 1.0,
      cachedInputPricePerMillion: 0.1,
    });
    expect(zeroPercentLarge.cacheableInputTokens).toBe(0);
    expect(zeroPercentLarge.nonCacheableInputTokens).toBe(
      Number.MAX_SAFE_INTEGER
    );
    expect(zeroPercentLarge.cacheWriteCost).toBe(0);
  });
});
