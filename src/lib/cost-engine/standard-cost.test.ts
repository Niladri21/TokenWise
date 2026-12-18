import { describe, expect, it } from "vitest";
import { calculateStandardTokenCost } from "@/lib/cost-engine/standard-cost";

describe("calculateStandardTokenCost", () => {
  it("calculates input, output, and total costs for normal token counts", () => {
    const result = calculateStandardTokenCost({
      inputTokens: 2_500_000,
      outputTokens: 500_000,
      rates: {
        inputPricePerMillion: 2.0,
        outputPricePerMillion: 10.0,
      },
    });

    expect(result.inputCost).toBeCloseTo(5.0, 10);
    expect(result.outputCost).toBeCloseTo(5.0, 10);
    expect(result.totalCost).toBeCloseTo(10.0, 10);
  });

  it("handles zero input tokens", () => {
    const result = calculateStandardTokenCost({
      inputTokens: 0,
      outputTokens: 1_000_000,
      rates: {
        inputPricePerMillion: 4.0,
        outputPricePerMillion: 20.0,
      },
    });

    expect(result).toEqual({
      inputCost: 0,
      outputCost: 20.0,
      totalCost: 20.0,
    });
  });

  it("handles zero output tokens", () => {
    const result = calculateStandardTokenCost({
      inputTokens: 1_000_000,
      outputTokens: 0,
      rates: {
        inputPricePerMillion: 4.0,
        outputPricePerMillion: 20.0,
      },
    });

    expect(result).toEqual({
      inputCost: 4.0,
      outputCost: 0,
      totalCost: 4.0,
    });
  });

  it("handles both token counts being zero", () => {
    const result = calculateStandardTokenCost({
      inputTokens: 0,
      outputTokens: 0,
      rates: {
        inputPricePerMillion: 3.0,
        outputPricePerMillion: 15.0,
      },
    });

    expect(result).toEqual({
      inputCost: 0,
      outputCost: 0,
      totalCost: 0,
    });
  });

  it("preserves precision for fractional-cent results", () => {
    const result = calculateStandardTokenCost({
      inputTokens: 1_250,
      outputTokens: 500,
      rates: {
        inputPricePerMillion: 0.1,
        outputPricePerMillion: 0.5,
      },
    });

    expect(result.inputCost).toBeCloseTo(0.000125, 12);
    expect(result.outputCost).toBeCloseTo(0.00025, 12);
    expect(result.totalCost).toBeCloseTo(0.000375, 12);
  });

  it("rejects fractional token counts", () => {
    expect(() =>
      calculateStandardTokenCost({
        inputTokens: 100.5,
        outputTokens: 50,
        rates: { inputPricePerMillion: 1.0, outputPricePerMillion: 2.0 },
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateStandardTokenCost({
        inputTokens: 100,
        outputTokens: 50.25,
        rates: { inputPricePerMillion: 1.0, outputPricePerMillion: 2.0 },
      })
    ).toThrow(RangeError);
  });

  it("rejects negative token counts", () => {
    expect(() =>
      calculateStandardTokenCost({
        inputTokens: -1,
        outputTokens: 50,
        rates: { inputPricePerMillion: 1.0, outputPricePerMillion: 2.0 },
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateStandardTokenCost({
        inputTokens: 100,
        outputTokens: -10,
        rates: { inputPricePerMillion: 1.0, outputPricePerMillion: 2.0 },
      })
    ).toThrow(RangeError);
  });

  it("rejects negative or non-finite prices", () => {
    const invalidPrices = [-0.01, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

    for (const badPrice of invalidPrices) {
      expect(() =>
        calculateStandardTokenCost({
          inputTokens: 1_000,
          outputTokens: 1_000,
          rates: { inputPricePerMillion: badPrice, outputPricePerMillion: 1.0 },
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateStandardTokenCost({
          inputTokens: 1_000,
          outputTokens: 1_000,
          rates: { inputPricePerMillion: 1.0, outputPricePerMillion: badPrice },
        })
      ).toThrow(RangeError);
    }
  });

  it("accepts safe integer token counts and rejects unsafe or non-finite token counts", () => {
    const safeResult = calculateStandardTokenCost({
      inputTokens: Number.MAX_SAFE_INTEGER,
      outputTokens: 0,
      rates: { inputPricePerMillion: 1.0, outputPricePerMillion: 1.0 },
    });
    expect(safeResult.inputCost).toBeGreaterThan(0);

    const invalidTokens = [
      Number.MAX_SAFE_INTEGER + 1,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];

    for (const badTokens of invalidTokens) {
      expect(() =>
        calculateStandardTokenCost({
          inputTokens: badTokens,
          outputTokens: 100,
          rates: { inputPricePerMillion: 1.0, outputPricePerMillion: 1.0 },
        })
      ).toThrow(RangeError);

      expect(() =>
        calculateStandardTokenCost({
          inputTokens: 100,
          outputTokens: badTokens,
          rates: { inputPricePerMillion: 1.0, outputPricePerMillion: 1.0 },
        })
      ).toThrow(RangeError);
    }
  });
});
