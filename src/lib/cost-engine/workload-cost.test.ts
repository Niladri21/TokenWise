import { describe, expect, it, vi } from "vitest";
import * as standardCostModule from "@/lib/cost-engine/standard-cost";
import { calculateWorkloadCost } from "@/lib/cost-engine/workload-cost";

const sampleRates = {
  inputPricePerMillion: 2.0,
  outputPricePerMillion: 10.0,
};

describe("calculateWorkloadCost", () => {
  it("calculates monthly token volumes and costs for a normal workload", () => {
    const result = calculateWorkloadCost({
      requestsPerMonth: 100_000,
      inputTokensPerRequest: 1_500,
      outputTokensPerRequest: 300,
      rates: sampleRates,
    });

    expect(result.monthlyInputTokens).toBe(150_000_000);
    expect(result.monthlyOutputTokens).toBe(30_000_000);
    expect(result.monthlyTotalTokens).toBe(180_000_000);
    expect(result.monthlyInputCost).toBeCloseTo(300.0, 10);
    expect(result.monthlyOutputCost).toBeCloseTo(300.0, 10);
    expect(result.monthlyTotalCost).toBeCloseTo(600.0, 10);
  });

  it("handles zero monthly requests", () => {
    const result = calculateWorkloadCost({
      requestsPerMonth: 0,
      inputTokensPerRequest: 1_500,
      outputTokensPerRequest: 300,
      rates: sampleRates,
    });

    expect(result).toEqual({
      monthlyInputTokens: 0,
      monthlyOutputTokens: 0,
      monthlyTotalTokens: 0,
      monthlyInputCost: 0,
      monthlyOutputCost: 0,
      monthlyTotalCost: 0,
    });
  });

  it("handles zero input tokens per request", () => {
    const result = calculateWorkloadCost({
      requestsPerMonth: 10_000,
      inputTokensPerRequest: 0,
      outputTokensPerRequest: 200,
      rates: sampleRates,
    });

    expect(result.monthlyInputTokens).toBe(0);
    expect(result.monthlyOutputTokens).toBe(2_000_000);
    expect(result.monthlyTotalTokens).toBe(2_000_000);
    expect(result.monthlyInputCost).toBe(0);
    expect(result.monthlyOutputCost).toBeCloseTo(20.0, 10);
    expect(result.monthlyTotalCost).toBeCloseTo(20.0, 10);
  });

  it("handles zero output tokens per request", () => {
    const result = calculateWorkloadCost({
      requestsPerMonth: 10_000,
      inputTokensPerRequest: 500,
      outputTokensPerRequest: 0,
      rates: sampleRates,
    });

    expect(result.monthlyInputTokens).toBe(5_000_000);
    expect(result.monthlyOutputTokens).toBe(0);
    expect(result.monthlyTotalTokens).toBe(5_000_000);
    expect(result.monthlyInputCost).toBeCloseTo(10.0, 10);
    expect(result.monthlyOutputCost).toBe(0);
    expect(result.monthlyTotalCost).toBeCloseTo(10.0, 10);
  });

  it("handles both input and output token counts being zero", () => {
    const result = calculateWorkloadCost({
      requestsPerMonth: 50_000,
      inputTokensPerRequest: 0,
      outputTokensPerRequest: 0,
      rates: sampleRates,
    });

    expect(result).toEqual({
      monthlyInputTokens: 0,
      monthlyOutputTokens: 0,
      monthlyTotalTokens: 0,
      monthlyInputCost: 0,
      monthlyOutputCost: 0,
      monthlyTotalCost: 0,
    });
  });

  it("rejects fractional workload values", () => {
    expect(() =>
      calculateWorkloadCost({
        requestsPerMonth: 10.5,
        inputTokensPerRequest: 100,
        outputTokensPerRequest: 50,
        rates: sampleRates,
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateWorkloadCost({
        requestsPerMonth: 10,
        inputTokensPerRequest: 100.25,
        outputTokensPerRequest: 50,
        rates: sampleRates,
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateWorkloadCost({
        requestsPerMonth: 10,
        inputTokensPerRequest: 100,
        outputTokensPerRequest: 50.75,
        rates: sampleRates,
      })
    ).toThrow(RangeError);
  });

  it("rejects negative workload values", () => {
    expect(() =>
      calculateWorkloadCost({
        requestsPerMonth: -1,
        inputTokensPerRequest: 100,
        outputTokensPerRequest: 50,
        rates: sampleRates,
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateWorkloadCost({
        requestsPerMonth: 10,
        inputTokensPerRequest: -5,
        outputTokensPerRequest: 50,
        rates: sampleRates,
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateWorkloadCost({
        requestsPerMonth: 10,
        inputTokensPerRequest: 100,
        outputTokensPerRequest: -5,
        rates: sampleRates,
      })
    ).toThrow(RangeError);
  });

  it("rejects non-finite workload values", () => {
    const nonFiniteValues = [
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];

    for (const invalid of nonFiniteValues) {
      expect(() =>
        calculateWorkloadCost({
          requestsPerMonth: invalid,
          inputTokensPerRequest: 100,
          outputTokensPerRequest: 50,
          rates: sampleRates,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateWorkloadCost({
          requestsPerMonth: 10,
          inputTokensPerRequest: invalid,
          outputTokensPerRequest: 50,
          rates: sampleRates,
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateWorkloadCost({
          requestsPerMonth: 10,
          inputTokensPerRequest: 100,
          outputTokensPerRequest: invalid,
          rates: sampleRates,
        })
      ).toThrow(RangeError);
    }
  });

  it("rejects unsafe monthly token multiplication", () => {
    expect(() =>
      calculateWorkloadCost({
        requestsPerMonth: 10_000_000_000,
        inputTokensPerRequest: 1_000_000,
        outputTokensPerRequest: 0,
        rates: sampleRates,
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateWorkloadCost({
        requestsPerMonth: 10_000_000_000,
        inputTokensPerRequest: 0,
        outputTokensPerRequest: 1_000_000,
        rates: sampleRates,
      })
    ).toThrow(RangeError);
  });

  it("rejects unsafe monthly total token addition", () => {
    // Each product is 5e15 (individually safe), but their sum (1e16) exceeds Number.MAX_SAFE_INTEGER.
    expect(() =>
      calculateWorkloadCost({
        requestsPerMonth: 5_000_000_000,
        inputTokensPerRequest: 1_000_000,
        outputTokensPerRequest: 1_000_000,
        rates: sampleRates,
      })
    ).toThrow(RangeError);
  });

  it("reuses calculateStandardTokenCost with computed monthly token counts", () => {
    const spy = vi.spyOn(standardCostModule, "calculateStandardTokenCost");

    const result = calculateWorkloadCost({
      requestsPerMonth: 25_000,
      inputTokensPerRequest: 800,
      outputTokensPerRequest: 200,
      rates: sampleRates,
    });

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith({
      inputTokens: 20_000_000,
      outputTokens: 5_000_000,
      rates: sampleRates,
    });
    expect(result.monthlyTotalCost).toBeCloseTo(90.0, 10);

    spy.mockRestore();
  });
});
