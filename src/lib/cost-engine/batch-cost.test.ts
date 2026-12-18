import { describe, expect, it } from "vitest";
import { calculateBatchCost } from "@/lib/cost-engine/batch-cost";

const baseRates = {
  inputPricePerMillion: 2.0,
  outputPricePerMillion: 10.0,
  batchInputPricePerMillion: 1.0,
  batchOutputPricePerMillion: 5.0,
};

describe("calculateBatchCost", () => {
  it("produces zero batch tokens and zero batch cost at 0% batch share", () => {
    const result = calculateBatchCost({
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 500_000,
      batchEligibleShare: 0,
      ...baseRates,
    });

    expect(result.batchEligibleInputTokens).toBe(0);
    expect(result.nonBatchInputTokens).toBe(1_000_000);
    expect(result.batchEligibleOutputTokens).toBe(0);
    expect(result.nonBatchOutputTokens).toBe(500_000);
    expect(result.batchInputCost).toBe(0);
    expect(result.batchOutputCost).toBe(0);
    expect(result.standardInputCost).toBeCloseTo(2.0, 10);
    expect(result.standardOutputCost).toBeCloseTo(5.0, 10);
    expect(result.totalInputCost).toBeCloseTo(2.0, 10);
    expect(result.totalOutputCost).toBeCloseTo(5.0, 10);
    expect(result.totalMonthlyCost).toBeCloseTo(7.0, 10);
    expect(result.isBatchFullySupported).toBe(true);
  });

  it("allocates all tokens to batch pricing at 100% batch share when both rates exist", () => {
    const result = calculateBatchCost({
      monthlyInputTokens: 2_000_000,
      monthlyOutputTokens: 1_000_000,
      batchEligibleShare: 100,
      ...baseRates,
    });

    expect(result.batchEligibleInputTokens).toBe(2_000_000);
    expect(result.nonBatchInputTokens).toBe(0);
    expect(result.batchEligibleOutputTokens).toBe(1_000_000);
    expect(result.nonBatchOutputTokens).toBe(0);
    expect(result.standardInputCost).toBe(0);
    expect(result.standardOutputCost).toBe(0);
    expect(result.batchInputCost).toBeCloseTo(2.0, 10);
    expect(result.batchOutputCost).toBeCloseTo(5.0, 10);
    expect(result.totalInputCost).toBeCloseTo(2.0, 10);
    expect(result.totalOutputCost).toBeCloseTo(5.0, 10);
    expect(result.totalMonthlyCost).toBeCloseTo(7.0, 10);
    expect(result.isBatchFullySupported).toBe(true);
  });

  it("calculates partial batch percentage costs and total monthly cost accurately", () => {
    const result = calculateBatchCost({
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 400_000,
      batchEligibleShare: 40,
      ...baseRates,
    });

    expect(result.batchEligibleInputTokens).toBe(400_000);
    expect(result.nonBatchInputTokens).toBe(600_000);
    expect(result.batchEligibleOutputTokens).toBe(160_000);
    expect(result.nonBatchOutputTokens).toBe(240_000);

    expect(result.standardInputCost).toBeCloseTo(1.2, 10);
    expect(result.batchInputCost).toBeCloseTo(0.4, 10);
    expect(result.totalInputCost).toBeCloseTo(1.6, 10);

    expect(result.standardOutputCost).toBeCloseTo(2.4, 10);
    expect(result.batchOutputCost).toBeCloseTo(0.8, 10);
    expect(result.totalOutputCost).toBeCloseTo(3.2, 10);

    expect(result.totalMonthlyCost).toBeCloseTo(4.8, 10);
    expect(result.isBatchFullySupported).toBe(true);
  });

  it("handles fractional token allocation and remainder with full precision", () => {
    const result = calculateBatchCost({
      monthlyInputTokens: 1_001,
      monthlyOutputTokens: 333,
      batchEligibleShare: 33.3,
      ...baseRates,
    });

    // Math.floor((1001 * 33.3) / 100) = 333; remainder = 668
    // Math.floor((333 * 33.3) / 100) = 110; remainder = 223
    expect(result.batchEligibleInputTokens).toBe(333);
    expect(result.nonBatchInputTokens).toBe(668);
    expect(result.batchEligibleOutputTokens).toBe(110);
    expect(result.nonBatchOutputTokens).toBe(223);

    expect(result.standardInputCost).toBeCloseTo(0.001336, 12);
    expect(result.batchInputCost).toBeCloseTo(0.000333, 12);
    expect(result.standardOutputCost).toBeCloseTo(0.00223, 12);
    expect(result.batchOutputCost).toBeCloseTo(0.00055, 12);
    expect(result.totalMonthlyCost).toBeCloseTo(0.004449, 12);
  });

  it("falls back to standard input pricing and marks unsupported when batch input rate is missing", () => {
    const result = calculateBatchCost({
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 1_000_000,
      batchEligibleShare: 50,
      inputPricePerMillion: 2.0,
      outputPricePerMillion: 10.0,
      batchOutputPricePerMillion: 5.0,
    });

    expect(result.standardInputCost).toBeCloseTo(2.0, 10);
    expect(result.batchInputCost).toBe(0);
    expect(result.standardOutputCost).toBeCloseTo(5.0, 10);
    expect(result.batchOutputCost).toBeCloseTo(2.5, 10);
    expect(result.totalMonthlyCost).toBeCloseTo(9.5, 10);
    expect(result.isBatchFullySupported).toBe(false);
  });

  it("falls back to standard output pricing and marks unsupported when batch output rate is missing", () => {
    const result = calculateBatchCost({
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 1_000_000,
      batchEligibleShare: 50,
      inputPricePerMillion: 2.0,
      outputPricePerMillion: 10.0,
      batchInputPricePerMillion: 1.0,
    });

    expect(result.standardInputCost).toBeCloseTo(1.0, 10);
    expect(result.batchInputCost).toBeCloseTo(0.5, 10);
    expect(result.standardOutputCost).toBeCloseTo(10.0, 10);
    expect(result.batchOutputCost).toBe(0);
    expect(result.totalMonthlyCost).toBeCloseTo(11.5, 10);
    expect(result.isBatchFullySupported).toBe(false);
  });

  it("prices all tokens at standard rates and marks unsupported when both batch rates are missing", () => {
    const result = calculateBatchCost({
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 500_000,
      batchEligibleShare: 80,
      inputPricePerMillion: 0.7,
      outputPricePerMillion: 2.1,
    });

    expect(result.standardInputCost).toBeCloseTo(0.7, 10);
    expect(result.batchInputCost).toBe(0);
    expect(result.standardOutputCost).toBeCloseTo(1.05, 10);
    expect(result.batchOutputCost).toBe(0);
    expect(result.totalMonthlyCost).toBeCloseTo(1.75, 10);
    expect(result.isBatchFullySupported).toBe(false);
  });

  it("handles zero input tokens", () => {
    const result = calculateBatchCost({
      monthlyInputTokens: 0,
      monthlyOutputTokens: 1_000_000,
      batchEligibleShare: 50,
      ...baseRates,
    });

    expect(result.batchEligibleInputTokens).toBe(0);
    expect(result.nonBatchInputTokens).toBe(0);
    expect(result.totalInputCost).toBe(0);
    expect(result.totalOutputCost).toBeCloseTo(7.5, 10);
    expect(result.totalMonthlyCost).toBeCloseTo(7.5, 10);
  });

  it("handles zero output tokens", () => {
    const result = calculateBatchCost({
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 0,
      batchEligibleShare: 50,
      ...baseRates,
    });

    expect(result.batchEligibleOutputTokens).toBe(0);
    expect(result.nonBatchOutputTokens).toBe(0);
    expect(result.totalOutputCost).toBe(0);
    expect(result.totalInputCost).toBeCloseTo(1.5, 10);
    expect(result.totalMonthlyCost).toBeCloseTo(1.5, 10);
  });

  it.each([
    { input: 0, output: 0, share: 0 },
    { input: 1, output: 1, share: 33.33 },
    { input: 999, output: 777, share: 66.666 },
    { input: 123_457, output: 98_765, share: 12.345 },
    { input: 5_000_003, output: 2_500_001, share: 99.99 },
    { input: 10_000_000, output: 4_000_000, share: 100 },
  ])(
    "preserves total token counts for input=$input, output=$output, share=$share%",
    ({ input, output, share }) => {
      const result = calculateBatchCost({
        monthlyInputTokens: input,
        monthlyOutputTokens: output,
        batchEligibleShare: share,
        ...baseRates,
      });

      expect(
        result.batchEligibleInputTokens + result.nonBatchInputTokens
      ).toBe(input);
      expect(
        result.batchEligibleOutputTokens + result.nonBatchOutputTokens
      ).toBe(output);
    }
  );

  it.each([-0.1, -25, 100.1, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects invalid batch percentage: %s",
    (badShare) => {
      expect(() =>
        calculateBatchCost({
          monthlyInputTokens: 1_000,
          monthlyOutputTokens: 1_000,
          batchEligibleShare: badShare,
          ...baseRates,
        })
      ).toThrow(RangeError);
    }
  );

  it.each([-0.01, -5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects negative or non-finite prices: %s",
    (badPrice) => {
      expect(() =>
        calculateBatchCost({
          monthlyInputTokens: 1_000,
          monthlyOutputTokens: 1_000,
          batchEligibleShare: 50,
          ...baseRates,
          inputPricePerMillion: badPrice,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateBatchCost({
          monthlyInputTokens: 1_000,
          monthlyOutputTokens: 1_000,
          batchEligibleShare: 50,
          ...baseRates,
          outputPricePerMillion: badPrice,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateBatchCost({
          monthlyInputTokens: 1_000,
          monthlyOutputTokens: 1_000,
          batchEligibleShare: 50,
          ...baseRates,
          batchInputPricePerMillion: badPrice,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateBatchCost({
          monthlyInputTokens: 1_000,
          monthlyOutputTokens: 1_000,
          batchEligibleShare: 50,
          ...baseRates,
          batchOutputPricePerMillion: badPrice,
        })
      ).toThrow(RangeError);
    }
  );

  it.each([-1, 10.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "rejects invalid token counts: %s",
    (badTokens) => {
      expect(() =>
        calculateBatchCost({
          monthlyInputTokens: badTokens,
          monthlyOutputTokens: 1_000,
          batchEligibleShare: 50,
          ...baseRates,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateBatchCost({
          monthlyInputTokens: 1_000,
          monthlyOutputTokens: badTokens,
          batchEligibleShare: 50,
          ...baseRates,
        })
      ).toThrow(RangeError);
    }
  );

  it("rejects unsafe intermediate token allocation that exceeds MAX_SAFE_INTEGER", () => {
    // 5e15 is a valid safe integer, but 5e15 * 50 = 2.5e17 exceeds Number.MAX_SAFE_INTEGER.
    expect(() =>
      calculateBatchCost({
        monthlyInputTokens: 5_000_000_000_000_000,
        monthlyOutputTokens: 1_000,
        batchEligibleShare: 50,
        ...baseRates,
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateBatchCost({
        monthlyInputTokens: 1_000,
        monthlyOutputTokens: 5_000_000_000_000_000,
        batchEligibleShare: 50,
        ...baseRates,
      })
    ).toThrow(RangeError);
  });
});
