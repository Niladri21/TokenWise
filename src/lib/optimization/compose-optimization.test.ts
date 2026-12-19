import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeWorkloads } from "@/lib/cost-engine/analyze-workloads";
import * as monthlyCostModule from "@/lib/cost-engine/monthly-workload-cost";
import { composePortfolioOptimization } from "@/lib/optimization/compose-optimization";
import type { ValidatedWorkloadLine } from "@/lib/schemas/workload.schema";

function makeLine(
  overrides: Partial<ValidatedWorkloadLine> = {}
): ValidatedWorkloadLine {
  return {
    id: "line-1",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 1_000,
    inputTokensPerRequest: 1_000,
    outputTokensPerRequest: 500,
    taskType: "chat",
    qualityRequirement: "cheapest_that_works",
    cacheablePrefixShare: 0,
    batchEligibleShare: 0,
    ...overrides,
  };
}

describe("composePortfolioOptimization", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("handles baseline-only composition with zero savings and isHypotheticalScenario = false", () => {
    // gpt-6.3-astra: 1M in ($8) + 0.5M out ($20) = $28.00
    const analysis = analyzeWorkloads([makeLine()]);
    const composed = composePortfolioOptimization({ analysis });

    expect(composed.isHypotheticalScenario).toBe(false);
    expect(composed.committedCapacity).toBeNull();
    expect(composed.summary.baselineKnownMonthlySpend).toBe(28);
    expect(composed.summary.preCapacityKnownMonthlySpend).toBe(28);
    expect(composed.summary.finalKnownMonthlySpend).toBe(28);
    expect(composed.summary.totalMonthlySavings).toBe(0);
    expect(composed.summary.totalAnnualizedSavings).toBe(0);
    expect(composed.summary.totalSavingsPercent).toBe(0);
    expect(composed.lines[0]?.appliedStrategyType).toBe("keep_baseline");
  });

  it("evaluates downgrade-only, routing-only, and committed-capacity-only compositions", () => {
    // gpt-6.3-astra ($28.00) -> gpt-6.2-sol ($7.00)
    const analysis = analyzeWorkloads([makeLine({ id: "l1" })]);

    // Downgrade only: $28 -> $7 ($21 savings, 75%)
    const downgradeOnly = composePortfolioOptimization({
      analysis,
      strategiesByLineId: {
        l1: { type: "model_downgrade", targetModelId: "gpt-6.2-sol" },
      },
    });
    expect(downgradeOnly.isHypotheticalScenario).toBe(true);
    expect(downgradeOnly.summary.finalKnownMonthlySpend).toBe(7);
    expect(downgradeOnly.summary.savingsByLever).toEqual({
      modelDowngradeMonthlySavings: 21,
      modelRoutingMonthlySavings: 0,
      committedCapacityMonthlySavings: 0,
    });
    expect(downgradeOnly.summary.totalSavingsPercent).toBe(75);

    // Routing only (40% to gpt-6.2-sol): 600*0.028 ($16.80) + 400*0.007 ($2.80) = $19.60 ($8.40 savings, 30%)
    const routingOnly = composePortfolioOptimization({
      analysis,
      strategiesByLineId: {
        l1: {
          type: "model_routing",
          secondaryModelId: "gpt-6.2-sol",
          routedSharePercent: 40,
        },
      },
    });
    expect(routingOnly.isHypotheticalScenario).toBe(true);
    expect(routingOnly.summary.finalKnownMonthlySpend).toBe(19.6);
    expect(routingOnly.summary.savingsByLever).toEqual({
      modelDowngradeMonthlySavings: 0,
      modelRoutingMonthlySavings: 8.4,
      committedCapacityMonthlySavings: 0,
    });

    // Committed capacity only: 20% off $28 = $5.60 savings -> $22.40
    const capacityOnly = composePortfolioOptimization({
      analysis,
      applyCommittedCapacity: true,
    });
    expect(capacityOnly.isHypotheticalScenario).toBe(true);
    expect(capacityOnly.committedCapacity).not.toBeNull();
    expect(capacityOnly.summary.finalKnownMonthlySpend).toBe(22.4);
    expect(capacityOnly.summary.savingsByLever).toEqual({
      modelDowngradeMonthlySavings: 0,
      modelRoutingMonthlySavings: 0,
      committedCapacityMonthlySavings: 5.6,
    });
  });

  it("applies downgrade + routing on separate lines followed by Meterline 20% ONCE with exact savings identity", () => {
    // Line 1: gpt-6.3-astra ($28.00) -> downgrade to gpt-6.2-sol ($7.00) -> downgrade savings = $21.00
    // Line 2: claude-opus-5-5 ($4 in / $20 out -> 1M in $4 + 0.5M out $10 = $14.00)
    //         -> 50% routed to claude-sonnet-5-5 ($2 in / $10 out -> $7.00 full -> $3.50 half + $7.00 primary = $10.50)
    //         -> routing savings = $3.50
    // Line 3: missing strategy -> defaults to keep_baseline (mistral-small-2603: 1M*$0.15 + 0.5M*$0.60 = $0.45)
    //
    // Baseline total: $28.00 + $14.00 + $0.45 = $42.45
    // Pre-capacity total: $7.00 + $10.50 + $0.45 = $17.95
    // Meterline 20% applied ONCE to $17.95 (NOT $42.45): discount = $3.59, final = $14.36
    // Total savings = $21.00 + $3.50 + $3.59 = $28.09 === $42.45 - $14.36
    const analysis = analyzeWorkloads([
      makeLine({ id: "l-openai", provider: "openai", modelId: "gpt-6.3-astra" }),
      makeLine({
        id: "l-anthropic",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
      }),
      makeLine({
        id: "l-mistral",
        provider: "mistral",
        modelId: "mistral-small-2603",
      }),
    ]);

    const composed = composePortfolioOptimization({
      analysis,
      strategiesByLineId: {
        "l-openai": { type: "model_downgrade", targetModelId: "gpt-6.2-sol" },
        "l-anthropic": {
          type: "model_routing",
          secondaryModelId: "claude-sonnet-5-5",
          routedSharePercent: 50,
        },
        // l-mistral intentionally omitted -> defaults to keep_baseline
      },
      applyCommittedCapacity: true,
    });

    expect(composed.summary.baselineKnownMonthlySpend).toBe(42.45);
    expect(composed.summary.preCapacityKnownMonthlySpend).toBe(17.95);
    expect(composed.summary.finalKnownMonthlySpend).toBe(14.36);

    const {
      modelDowngradeMonthlySavings,
      modelRoutingMonthlySavings,
      committedCapacityMonthlySavings,
    } = composed.summary.savingsByLever;

    expect(modelDowngradeMonthlySavings).toBe(21);
    expect(modelRoutingMonthlySavings).toBe(3.5);
    // Proves committed capacity applied to post-model spend ($17.95 * 20% = $3.59), NOT baseline ($42.45 * 20% = $8.49)
    expect(committedCapacityMonthlySavings).toBe(3.59);

    // Exact savings identity
    expect(
      Number(
        (
          modelDowngradeMonthlySavings +
          modelRoutingMonthlySavings +
          committedCapacityMonthlySavings
        ).toFixed(10)
      )
    ).toBe(composed.summary.totalMonthlySavings);
    expect(composed.summary.totalMonthlySavings).toBe(28.09);
    expect(composed.summary.totalAnnualizedSavings).toBe(337.08);

    // Omitted line defaulted to keep_baseline and received 20% committed capacity on finalKnownMonthlyCost
    const mistralLine = composed.lines.find((l) => l.lineId === "l-mistral");
    expect(mistralLine?.appliedStrategyType).toBe("keep_baseline");
    expect(mistralLine?.preCapacityKnownMonthlyCost).toBe(0.45);
    expect(mistralLine?.finalKnownMonthlyCost).toBe(0.36);
  });

  it("does not double-count caching or batch discounts already included in the cost engine", () => {
    // gpt-6.2-sol with 50% cache and 50% batch -> already priced at $4.5375 by analyzeWorkloads
    const analysis = analyzeWorkloads([
      makeLine({
        id: "l-cached-batch",
        provider: "openai",
        modelId: "gpt-6.2-sol",
        cacheablePrefixShare: 50,
        batchEligibleShare: 50,
      }),
    ]);

    const composed = composePortfolioOptimization({
      analysis,
      applyCommittedCapacity: false,
    });

    expect(composed.summary.baselineKnownMonthlySpend).toBe(4.5375);
    expect(composed.summary.finalKnownMonthlySpend).toBe(4.5375);
    expect(composed.summary.totalMonthlySavings).toBe(0);
  });

  it("falls back safely to baseline for ineligible, unknown, or failing optimization targets without excluding the line", () => {
    // frontier workload cannot downgrade to gpt-6.2-sol; unknown target cannot route
    const analysis = analyzeWorkloads([
      makeLine({
        id: "l-frontier",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        qualityRequirement: "frontier",
      }),
      makeLine({
        id: "l-unknown-route",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        qualityRequirement: "cheapest_that_works",
      }),
    ]);

    const composed = composePortfolioOptimization({
      analysis,
      strategiesByLineId: {
        "l-frontier": {
          type: "model_downgrade",
          targetModelId: "gpt-6.2-sol",
        },
        "l-unknown-route": {
          type: "model_routing",
          secondaryModelId: "gpt-99-unknown",
          routedSharePercent: 50,
        },
      },
    });

    expect(composed.isHypotheticalScenario).toBe(false);
    expect(composed.summary.isPartial).toBe(false);
    expect(composed.summary.calculatedLineCount).toBe(2);
    expect(composed.summary.totalMonthlySavings).toBe(0);
    expect(composed.lines[0]?.appliedStrategyType).toBe("keep_baseline");
    expect(composed.lines[0]?.fallbackReason).toContain("ineligible");
    expect(composed.lines[1]?.appliedStrategyType).toBe("keep_baseline");
    expect(composed.lines[1]?.fallbackReason).toContain("ineligible");
  });

  it("falls back safely when a candidate calculation throws during composition", () => {
    const analysis = analyzeWorkloads([makeLine({ id: "l-err" })]);

    vi.spyOn(
      monthlyCostModule,
      "calculateMonthlyWorkloadCost"
    ).mockImplementation(() => {
      throw new RangeError("Simulated optimization calculation error");
    });

    const composed = composePortfolioOptimization({
      analysis,
      strategiesByLineId: {
        "l-err": {
          type: "model_routing",
          secondaryModelId: "gpt-6.2-sol",
          routedSharePercent: 50,
        },
      },
    });

    expect(composed.lines[0]?.appliedStrategyType).toBe("keep_baseline");
    expect(composed.lines[0]?.fallbackReason).toContain(
      "Simulated optimization calculation error"
    );
    expect(composed.summary.finalKnownMonthlySpend).toBe(28);
    expect(composed.summary.totalMonthlySavings).toBe(0);
  });

  it("excludes unpriced and calculation-error baseline lines and preserves partial status and warnings", () => {
    const analysis = analyzeWorkloads([
      makeLine({
        id: "l-ds",
        provider: "deepseek",
        modelId: "deepseek-v4-pro",
        qualityRequirement: "cheapest_that_works",
      }),
      makeLine({
        id: "l-unpriced",
        provider: "openai",
        modelId: "gpt-99-unknown",
      }),
      makeLine({
        id: "l-overflow",
        provider: "openai",
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 1_000_000_000_000,
        inputTokensPerRequest: 100_000,
        outputTokensPerRequest: 0,
      }),
    ]);

    const snapshotBefore = structuredClone(analysis);

    const composed = composePortfolioOptimization({
      analysis,
      strategiesByLineId: {
        "l-ds": { type: "model_downgrade", targetModelId: "deepseek-flash" },
      },
      applyCommittedCapacity: true,
    });

    expect(composed.summary.isPartial).toBe(true);
    expect(composed.summary.calculatedLineCount).toBe(1);
    expect(composed.summary.unpricedLineCount).toBe(1);
    expect(composed.summary.errorLineCount).toBe(1);
    expect(composed.committedCapacity?.isPartial).toBe(true);
    expect(composed.committedCapacity?.excludedLineCount).toBe(2);
    expect(composed.warnings.map((w) => w.code)).toContain(
      "time_dependent_traffic_share_missing"
    );
    expect(composed.lines[1]?.appliedStrategyType).toBe("excluded");
    expect(composed.lines[2]?.appliedStrategyType).toBe("excluded");

    // Input immutability check
    expect(analysis).toEqual(snapshotBefore);
  });

  it("preserves negative savings honestly for a valid more-expensive routing scenario", () => {
    // Baseline: gpt-6-luna ($0.35) -> routing 50% to gpt-6.2-sol ($7.00 full -> $3.50 half + $0.175 = $3.675)
    const analysis = analyzeWorkloads([
      makeLine({
        id: "l-luna",
        provider: "openai",
        modelId: "gpt-6-luna",
        qualityRequirement: "cheapest_that_works",
      }),
    ]);

    const composed = composePortfolioOptimization({
      analysis,
      strategiesByLineId: {
        "l-luna": {
          type: "model_routing",
          secondaryModelId: "gpt-6.2-sol",
          routedSharePercent: 50,
        },
      },
    });

    expect(composed.lines[0]?.appliedStrategyType).toBe("model_routing");
    expect(composed.lines[0]?.modelLeverMonthlySavings).toBe(-3.325);
    expect(composed.summary.savingsByLever.modelRoutingMonthlySavings).toBe(
      -3.325
    );
    expect(composed.summary.totalMonthlySavings).toBe(-3.325);
  });

  it("handles zero-spend and empty portfolios cleanly without NaN", () => {
    const emptyAnalysis = analyzeWorkloads([]);
    const emptyComposed = composePortfolioOptimization({
      analysis: emptyAnalysis,
      applyCommittedCapacity: true,
    });
    expect(emptyComposed.summary.baselineKnownMonthlySpend).toBe(0);
    expect(emptyComposed.summary.finalKnownMonthlySpend).toBe(0);
    expect(emptyComposed.summary.totalMonthlySavings).toBe(0);
    expect(emptyComposed.summary.totalSavingsPercent).toBeNull();
    expect(emptyComposed.summary.isPartial).toBe(false);

    const zeroReqAnalysis = analyzeWorkloads([
      makeLine({ id: "l-zero", requestsPerMonth: 0 }),
    ]);
    const zeroComposed = composePortfolioOptimization({
      analysis: zeroReqAnalysis,
      applyCommittedCapacity: true,
    });
    expect(zeroComposed.summary.totalSavingsPercent).toBeNull();
    expect(zeroComposed.summary.finalKnownMonthlySpend).toBe(0);
  });
});
