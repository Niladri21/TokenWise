import { describe, expect, it } from "vitest";
import { analyzeWorkloads } from "@/lib/cost-engine/analyze-workloads";
import {
  evaluateCommittedCapacity,
  METERLINE_COMMITTED_CAPACITY_DISCOUNT_PERCENT,
} from "@/lib/optimization/committed-capacity";
import type { ValidatedWorkloadLine } from "@/lib/schemas/workload.schema";

function makeLine(
  overrides: Partial<ValidatedWorkloadLine> = {}
): ValidatedWorkloadLine {
  return {
    id: "line-1",
    provider: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 1_000,
    inputTokensPerRequest: 1_000,
    outputTokensPerRequest: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    cacheablePrefixShare: 0,
    batchEligibleShare: 0,
    ...overrides,
  };
}

describe("evaluateCommittedCapacity", () => {
  it("applies exactly 20% off positive known monthly list-price spend and computes annualized savings", () => {
    const result = evaluateCommittedCapacity({ knownMonthlyListSpend: 1000 });

    expect(result.isHypotheticalScenario).toBe(true);
    expect(result.scenarioLabel).toContain("20%");
    expect(result.discountPercent).toBe(
      METERLINE_COMMITTED_CAPACITY_DISCOUNT_PERCENT
    );
    expect(result.effectiveSavingsPercent).toBe(20);
    expect(result.knownMonthlyListSpend).toBe(1000);
    expect(result.estimatedMonthlyDiscount).toBe(200);
    expect(result.estimatedCommittedMonthlySpend).toBe(800);
    expect(result.estimatedAnnualizedSavings).toBe(2400);
    expect(result.isPartial).toBe(false);
    expect(
      result.assumptions.some((a) => /assignment assumption/i.test(a))
    ).toBe(true);
  });

  it("handles zero spend cleanly without NaN or invalid percentages", () => {
    const result = evaluateCommittedCapacity({ knownMonthlyListSpend: 0 });

    expect(result.knownMonthlyListSpend).toBe(0);
    expect(result.estimatedMonthlyDiscount).toBe(0);
    expect(result.estimatedCommittedMonthlySpend).toBe(0);
    expect(result.estimatedAnnualizedSavings).toBe(0);
    expect(result.discountPercent).toBe(20);
    expect(result.effectiveSavingsPercent).toBeNull();
  });

  it("avoids IEEE-754 floating-point artifacts and preserves sub-cent precision", () => {
    // 0.3 * 0.2 = 0.060000000000000005 in raw IEEE-754
    const thirtyCents = evaluateCommittedCapacity({
      knownMonthlyListSpend: 0.3,
    });
    expect(thirtyCents.estimatedMonthlyDiscount).toBe(0.06);
    expect(thirtyCents.estimatedCommittedMonthlySpend).toBe(0.24);
    expect(thirtyCents.estimatedAnnualizedSavings).toBe(0.72);

    // 19.99 * 0.2 = 3.9980000000000002 in raw IEEE-754
    const oddDollar = evaluateCommittedCapacity({
      knownMonthlyListSpend: 19.99,
    });
    expect(oddDollar.estimatedMonthlyDiscount).toBe(3.998);
    expect(oddDollar.estimatedCommittedMonthlySpend).toBe(15.992);
    expect(oddDollar.estimatedAnnualizedSavings).toBe(47.976);

    // Sub-cent spend: $0.0006 -> $0.00012 discount, $0.00048 committed, $0.00144/yr
    const subCent = evaluateCommittedCapacity({
      knownMonthlyListSpend: 0.0006,
    });
    expect(subCent.estimatedMonthlyDiscount).toBe(0.00012);
    expect(subCent.estimatedCommittedMonthlySpend).toBe(0.00048);
    expect(subCent.estimatedAnnualizedSavings).toBe(0.00144);
  });

  it("preserves partial-portfolio status, excluded line counts, and upstream warnings without mutating analysis", () => {
    const analysis = analyzeWorkloads([
      // DeepSeek V4 Pro: $1.32 in / $3.96 out -> 1M in ($1.32) + 0.5M out ($1.98) = $3.30 + warning
      makeLine({
        id: "line-ds",
        provider: "deepseek",
        modelId: "deepseek-v4-pro",
      }),
      // Unpriced model
      makeLine({
        id: "line-unpriced",
        provider: "openai",
        modelId: "gpt-99-unknown",
      }),
    ]);

    const snapshotBefore = structuredClone(analysis);
    const result = evaluateCommittedCapacity({ analysis });

    expect(result.isPartial).toBe(true);
    expect(result.calculatedLineCount).toBe(1);
    expect(result.excludedLineCount).toBe(1);
    expect(result.knownMonthlyListSpend).toBe(3.3);
    expect(result.estimatedMonthlyDiscount).toBe(0.66);
    expect(result.estimatedCommittedMonthlySpend).toBe(2.64);
    expect(result.estimatedAnnualizedSavings).toBe(7.92);
    expect(result.warnings.map((w) => w.code)).toContain(
      "time_dependent_traffic_share_missing"
    );
    expect(result.assumptions.some((a) => /partial portfolio/i.test(a))).toBe(
      true
    );

    // Verify input analysis object was not mutated and no second discount was applied
    expect(analysis).toEqual(snapshotBefore);
    expect(analysis.aggregate.totalKnownMonthlySpend).toBeCloseTo(3.3, 10);
  });

  it("rejects negative, NaN, infinite, and unsafe monetary inputs", () => {
    expect(() =>
      evaluateCommittedCapacity({ knownMonthlyListSpend: -1 })
    ).toThrow(RangeError);
    expect(() =>
      evaluateCommittedCapacity({ knownMonthlyListSpend: Number.NaN })
    ).toThrow(RangeError);
    expect(() =>
      evaluateCommittedCapacity({ knownMonthlyListSpend: Number.POSITIVE_INFINITY })
    ).toThrow(RangeError);
    expect(() =>
      evaluateCommittedCapacity({ knownMonthlyListSpend: 1e15 })
    ).toThrow(RangeError);
    expect(() =>
      evaluateCommittedCapacity({
        knownMonthlyListSpend: 100,
        excludedLineCount: -2,
      })
    ).toThrow(RangeError);
  });
});
