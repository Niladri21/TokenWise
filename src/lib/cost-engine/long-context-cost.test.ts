import { describe, expect, it } from "vitest";
import { calculateLongContextCost } from "@/lib/cost-engine/long-context-cost";

const standardRates = {
  inputPricePerMillion: 2.0,
  outputPricePerMillion: 10.0,
};

const longContextConfig = {
  thresholdInputTokens: 272_000,
  rates: {
    inputPricePerMillion: 4.0,
    outputPricePerMillion: 20.0,
  },
};

describe("calculateLongContextCost", () => {
  it("uses standard rates when no long-context configuration is provided", () => {
    const result = calculateLongContextCost({
      inputTokens: 500_000,
      outputTokens: 50_000,
      standardRates,
    });

    expect(result.isLongContextTriggered).toBe(false);
    expect(result.appliedPricingTier).toBe("standard");
    expect(result.appliedRates).toEqual(standardRates);
    expect(result.inputCost).toBeCloseTo(1.0, 10);
    expect(result.outputCost).toBeCloseTo(0.5, 10);
    expect(result.totalCost).toBeCloseTo(1.5, 10);
  });

  it("uses standard rates when input tokens are below the threshold", () => {
    const result = calculateLongContextCost({
      inputTokens: 100_000,
      outputTokens: 10_000,
      standardRates,
      longContextPricing: longContextConfig,
    });

    expect(result.isLongContextTriggered).toBe(false);
    expect(result.appliedPricingTier).toBe("standard");
    expect(result.appliedRates).toEqual(standardRates);
    expect(result.inputCost).toBeCloseTo(0.2, 10);
    expect(result.outputCost).toBeCloseTo(0.1, 10);
    expect(result.totalCost).toBeCloseTo(0.3, 10);
  });

  it("uses standard rates when input tokens are exactly at the threshold", () => {
    const result = calculateLongContextCost({
      inputTokens: 272_000,
      outputTokens: 10_000,
      standardRates,
      longContextPricing: longContextConfig,
    });

    expect(result.isLongContextTriggered).toBe(false);
    expect(result.appliedPricingTier).toBe("standard");
    expect(result.appliedRates).toEqual(standardRates);
    expect(result.inputCost).toBeCloseTo(0.544, 10);
    expect(result.outputCost).toBeCloseTo(0.1, 10);
    expect(result.totalCost).toBeCloseTo(0.644, 10);
  });

  it("triggers long-context pricing for the entire request when input tokens are one above threshold", () => {
    const result = calculateLongContextCost({
      inputTokens: 272_001,
      outputTokens: 10_000,
      standardRates,
      longContextPricing: longContextConfig,
    });

    expect(result.isLongContextTriggered).toBe(true);
    expect(result.appliedPricingTier).toBe("long_context");
    expect(result.appliedRates).toEqual(longContextConfig.rates);
    // Entire 272,001 input tokens at $4.00/M and 10,000 output tokens at $20.00/M
    expect(result.inputCost).toBeCloseTo(1.088004, 12);
    expect(result.outputCost).toBeCloseTo(0.2, 12);
    expect(result.totalCost).toBeCloseTo(1.288004, 12);
  });

  it("applies distinct standard and long-context input/output rates cleanly", () => {
    const result = calculateLongContextCost({
      inputTokens: 200_000,
      outputTokens: 20_000,
      standardRates: {
        inputPricePerMillion: 0.1,
        outputPricePerMillion: 0.5,
      },
      longContextPricing: {
        thresholdInputTokens: 100_000,
        rates: {
          inputPricePerMillion: 0.5,
          outputPricePerMillion: 2.5,
        },
      },
    });

    expect(result.isLongContextTriggered).toBe(true);
    expect(result.appliedPricingTier).toBe("long_context");
    expect(result.appliedRates).toEqual({
      inputPricePerMillion: 0.5,
      outputPricePerMillion: 2.5,
    });
    expect(result.inputCost).toBeCloseTo(0.1, 10);
    expect(result.outputCost).toBeCloseTo(0.05, 10);
    expect(result.totalCost).toBeCloseTo(0.15, 10);
  });

  it("handles zero input tokens", () => {
    const result = calculateLongContextCost({
      inputTokens: 0,
      outputTokens: 10_000,
      standardRates,
      longContextPricing: longContextConfig,
    });

    expect(result.isLongContextTriggered).toBe(false);
    expect(result.appliedPricingTier).toBe("standard");
    expect(result.inputCost).toBe(0);
    expect(result.outputCost).toBeCloseTo(0.1, 10);
    expect(result.totalCost).toBeCloseTo(0.1, 10);
  });

  it("handles zero output tokens above threshold", () => {
    const result = calculateLongContextCost({
      inputTokens: 300_000,
      outputTokens: 0,
      standardRates,
      longContextPricing: longContextConfig,
    });

    expect(result.isLongContextTriggered).toBe(true);
    expect(result.appliedPricingTier).toBe("long_context");
    expect(result.inputCost).toBeCloseTo(1.2, 10);
    expect(result.outputCost).toBe(0);
    expect(result.totalCost).toBeCloseTo(1.2, 10);
  });

  it("handles both input and output tokens being zero", () => {
    const result = calculateLongContextCost({
      inputTokens: 0,
      outputTokens: 0,
      standardRates,
      longContextPricing: longContextConfig,
    });

    expect(result.isLongContextTriggered).toBe(false);
    expect(result.appliedPricingTier).toBe("standard");
    expect(result.inputCost).toBe(0);
    expect(result.outputCost).toBe(0);
    expect(result.totalCost).toBe(0);
  });

  it("preserves full sub-cent precision without rounding", () => {
    const result = calculateLongContextCost({
      inputTokens: 100_001,
      outputTokens: 3,
      standardRates: {
        inputPricePerMillion: 0.1,
        outputPricePerMillion: 0.5,
      },
      longContextPricing: {
        thresholdInputTokens: 100_000,
        rates: {
          inputPricePerMillion: 0.5,
          outputPricePerMillion: 2.5,
        },
      },
    });

    expect(result.inputCost).toBeCloseTo(0.0500005, 12);
    expect(result.outputCost).toBeCloseTo(0.0000075, 12);
    expect(result.totalCost).toBeCloseTo(0.050008, 12);
  });

  it.each([0, -1, 100_000.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid threshold even when input tokens are low: %s",
    (badThreshold) => {
      expect(() =>
        calculateLongContextCost({
          inputTokens: 100,
          outputTokens: 50,
          standardRates,
          longContextPricing: {
            thresholdInputTokens: badThreshold,
            rates: longContextConfig.rates,
          },
        })
      ).toThrow(RangeError);
    }
  );

  it.each([-1, 10.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid token counts: %s",
    (badTokens) => {
      expect(() =>
        calculateLongContextCost({
          inputTokens: badTokens,
          outputTokens: 100,
          standardRates,
          longContextPricing: longContextConfig,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateLongContextCost({
          inputTokens: 100,
          outputTokens: badTokens,
          standardRates,
          longContextPricing: longContextConfig,
        })
      ).toThrow(RangeError);
    }
  );

  it.each([-0.01, -5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects negative or non-finite standard and long-context prices: %s",
    (badPrice) => {
      expect(() =>
        calculateLongContextCost({
          inputTokens: 300_000,
          outputTokens: 1_000,
          standardRates: { inputPricePerMillion: badPrice, outputPricePerMillion: 10.0 },
          longContextPricing: longContextConfig,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateLongContextCost({
          inputTokens: 1_000,
          outputTokens: 1_000,
          standardRates,
          longContextPricing: {
            thresholdInputTokens: 272_000,
            rates: { inputPricePerMillion: badPrice, outputPricePerMillion: 20.0 },
          },
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateLongContextCost({
          inputTokens: 1_000,
          outputTokens: 1_000,
          standardRates,
          longContextPricing: {
            thresholdInputTokens: 272_000,
            rates: { inputPricePerMillion: 4.0, outputPricePerMillion: badPrice },
          },
        })
      ).toThrow(RangeError);
    }
  );
});
