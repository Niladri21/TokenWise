import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeWorkloads } from "@/lib/cost-engine/analyze-workloads";
import * as monthlyCostModule from "@/lib/cost-engine/monthly-workload-cost";
import { evaluateModelRoutingScenario } from "@/lib/optimization/model-routing";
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

function getAnalyzedLine(overrides: Partial<ValidatedWorkloadLine> = {}) {
  const analysis = analyzeWorkloads([makeLine(overrides)]);
  const line = analysis.lines[0];
  if (!line) {
    throw new Error("Expected analyzed line");
  }
  return line;
}

describe("evaluateModelRoutingScenario", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("evaluates 0%, 100%, and intermediate routing shares accurately", () => {
    // Baseline: gpt-6.3-astra ($8 in / $40 out), 1,000 req * (1,000 in + 500 out) = $28.00
    // Secondary: gpt-6.2-sol ($2 in / $10 out), 1,000 req = $7.00
    const baseline = getAnalyzedLine();

    // 0% routed -> all 1,000 requests stay on primary ($28.00), $0 savings
    const zeroPct = evaluateModelRoutingScenario({
      baseline,
      secondaryModelId: "gpt-6.2-sol",
      routedSharePercent: 0,
    });
    expect(zeroPct.status).toBe("evaluated");
    if (zeroPct.status === "evaluated") {
      expect(zeroPct.isHypotheticalScenario).toBe(true);
      expect(zeroPct.primaryRequests).toBe(1_000);
      expect(zeroPct.secondaryRequests).toBe(0);
      expect(zeroPct.actualRoutedSharePercent).toBe(0);
      expect(zeroPct.combinedKnownMonthlyCost).toBeCloseTo(28.0, 10);
      expect(zeroPct.monthlySavings).toBeCloseTo(0, 10);
      expect(zeroPct.costComparison).toBe("equal");
    }

    // 100% routed -> all 1,000 requests on secondary ($7.00), $21.00 (75%) savings
    const fullPct = evaluateModelRoutingScenario({
      baseline,
      secondaryModelId: "gpt-6.2-sol",
      routedSharePercent: 100,
    });
    expect(fullPct.status).toBe("evaluated");
    if (fullPct.status === "evaluated") {
      expect(fullPct.primaryRequests).toBe(0);
      expect(fullPct.secondaryRequests).toBe(1_000);
      expect(fullPct.actualRoutedSharePercent).toBe(100);
      expect(fullPct.combinedKnownMonthlyCost).toBeCloseTo(7.0, 10);
      expect(fullPct.monthlySavings).toBeCloseTo(21.0, 10);
      expect(fullPct.savingsPercent).toBeCloseTo(75.0, 10);
      expect(fullPct.costComparison).toBe("cheaper");
    }

    // 40% routed -> 600 primary ($16.80) + 400 secondary ($2.80) = $19.60, savings $8.40 (30%)
    const midPct = evaluateModelRoutingScenario({
      baseline,
      secondaryModelId: "gpt-6.2-sol",
      routedSharePercent: 40,
    });
    expect(midPct.status).toBe("evaluated");
    if (midPct.status === "evaluated") {
      expect(midPct.primaryRequests).toBe(600);
      expect(midPct.secondaryRequests).toBe(400);
      expect(midPct.primaryKnownMonthlyCost).toBeCloseTo(16.8, 10);
      expect(midPct.secondaryKnownMonthlyCost).toBeCloseTo(2.8, 10);
      expect(midPct.combinedKnownMonthlyCost).toBeCloseTo(19.6, 10);
      expect(midPct.monthlySavings).toBeCloseTo(8.4, 10);
      expect(midPct.savingsPercent).toBeCloseTo(30.0, 10);
    }
  });

  it("allocates fractional requests deterministically with floor rounding and exact conservation", () => {
    // 101 requests * 33.3% = 33.633 -> floor = 33 secondary, 68 primary (33 + 68 = 101)
    const baseline = getAnalyzedLine({ requestsPerMonth: 101 });
    const scenario = evaluateModelRoutingScenario({
      baseline,
      secondaryModelId: "gpt-6.2-sol",
      routedSharePercent: 33.3,
    });

    expect(scenario.status).toBe("evaluated");
    if (scenario.status === "evaluated") {
      expect(scenario.secondaryRequests).toBe(33);
      expect(scenario.primaryRequests).toBe(68);
      expect(scenario.primaryRequests + scenario.secondaryRequests).toBe(101);
      expect(scenario.requestedRoutedSharePercent).toBe(33.3);
      expect(scenario.actualRoutedSharePercent).toBeCloseTo(
        (33 / 101) * 100,
        10
      );
    }
  });

  it("enforces same-provider default and rejects cross-provider targets unless explicitly opted in", () => {
    const baseline = getAnalyzedLine({ provider: "openai" });

    const blockedCrossProvider = evaluateModelRoutingScenario({
      baseline,
      secondaryProvider: "anthropic",
      secondaryModelId: "claude-sonnet-5-5",
      routedSharePercent: 50,
    });
    expect(blockedCrossProvider.status).toBe("ineligible_secondary_model");
    if (blockedCrossProvider.status === "ineligible_secondary_model") {
      expect(blockedCrossProvider.reasonCodes).toContain("different_provider");
    }

    const optedInCrossProvider = evaluateModelRoutingScenario({
      baseline,
      secondaryProvider: "anthropic",
      secondaryModelId: "claude-sonnet-5-5",
      routedSharePercent: 50,
      sameProviderOnly: false,
    });
    expect(optedInCrossProvider.status).toBe("evaluated");
    if (optedInCrossProvider.status === "evaluated") {
      expect(optedInCrossProvider.isSameProvider).toBe(false);
      expect(optedInCrossProvider.secondaryModel.id).toBe("claude-sonnet-5-5");
    }
  });

  it("rejects invalid routedSharePercent, empty secondaryModelId, and invalid request counts", () => {
    const baseline = getAnalyzedLine();

    expect(() =>
      evaluateModelRoutingScenario({
        baseline,
        secondaryModelId: "gpt-6.2-sol",
        routedSharePercent: -1,
      })
    ).toThrow(RangeError);

    expect(() =>
      evaluateModelRoutingScenario({
        baseline,
        secondaryModelId: "gpt-6.2-sol",
        routedSharePercent: 101,
      })
    ).toThrow(RangeError);

    expect(() =>
      evaluateModelRoutingScenario({
        baseline,
        secondaryModelId: "gpt-6.2-sol",
        routedSharePercent: Number.NaN,
      })
    ).toThrow(RangeError);

    expect(() =>
      evaluateModelRoutingScenario({
        baseline,
        secondaryModelId: "   ",
        routedSharePercent: 50,
      })
    ).toThrow(RangeError);

    if (baseline.status === "calculated") {
      const invalidReqBaseline = {
        ...baseline,
        workload: { ...baseline.workload, requestsPerMonth: -10 },
      };
      expect(() =>
        evaluateModelRoutingScenario({
          baseline: invalidReqBaseline,
          secondaryModelId: "gpt-6.2-sol",
          routedSharePercent: 50,
        })
      ).toThrow(RangeError);
    }
  });

  it("handles ineligible, unknown, and baseline-skipped scenarios honestly", () => {
    // frontier workload cannot route to mid_tier gpt-6.2-sol
    const frontierBaseline = getAnalyzedLine({ qualityRequirement: "frontier" });
    const ineligible = evaluateModelRoutingScenario({
      baseline: frontierBaseline,
      secondaryModelId: "gpt-6.2-sol",
      routedSharePercent: 50,
    });
    expect(ineligible.status).toBe("ineligible_secondary_model");
    if (ineligible.status === "ineligible_secondary_model") {
      expect(ineligible.reasonCodes).toContain("below_quality_requirement");
    }

    // Unknown secondary model
    const unknownTarget = evaluateModelRoutingScenario({
      baseline: getAnalyzedLine(),
      secondaryModelId: "gpt-99-unknown",
      routedSharePercent: 50,
    });
    expect(unknownTarget.status).toBe("ineligible_secondary_model");

    // Unpriced baseline
    const unpricedBaseline = getAnalyzedLine({ modelId: "gpt-99-unknown" });
    const skippedUnpriced = evaluateModelRoutingScenario({
      baseline: unpricedBaseline,
      secondaryModelId: "gpt-6.2-sol",
      routedSharePercent: 50,
    });
    expect(skippedUnpriced.status).toBe("skipped_unpriced_baseline");
  });

  it("handles zero-request workloads cleanly without NaN savings", () => {
    const zeroReqBaseline = getAnalyzedLine({ requestsPerMonth: 0 });
    const scenario = evaluateModelRoutingScenario({
      baseline: zeroReqBaseline,
      secondaryModelId: "gpt-6.2-sol",
      routedSharePercent: 50,
    });

    expect(scenario.status).toBe("evaluated");
    if (scenario.status === "evaluated") {
      expect(scenario.primaryRequests).toBe(0);
      expect(scenario.secondaryRequests).toBe(0);
      expect(scenario.actualRoutedSharePercent).toBe(0);
      expect(scenario.combinedKnownMonthlyCost).toBe(0);
      expect(scenario.monthlySavings).toBe(0);
      expect(scenario.savingsPercent).toBeNull();
      expect(scenario.costComparison).toBe("equal");
    }
  });

  it("preserves calculator warnings from both primary and secondary allocations (DeepSeek)", () => {
    const dsBaseline = getAnalyzedLine({
      provider: "deepseek",
      modelId: "deepseek-v4-pro",
      requestsPerMonth: 1_000,
      qualityRequirement: "cheapest_that_works",
      batchEligibleShare: 20,
    });

    const scenario = evaluateModelRoutingScenario({
      baseline: dsBaseline,
      secondaryModelId: "deepseek-flash",
      routedSharePercent: 60,
    });

    expect(scenario.status).toBe("evaluated");
    if (scenario.status === "evaluated") {
      const primaryCodes = scenario.warnings
        .filter((w) => w.source === "primary")
        .map((w) => w.code);
      const secondaryCodes = scenario.warnings
        .filter((w) => w.source === "secondary")
        .map((w) => w.code);

      expect(primaryCodes).toContain("time_dependent_traffic_share_missing");
      expect(secondaryCodes).toContain("time_dependent_traffic_share_missing");
      expect(secondaryCodes).toContain("batch_input_price_missing");
    }
  });

  it("returns calculation_error cleanly when a routed allocation calculation fails", () => {
    const baseline = getAnalyzedLine();
    const realCalc = monthlyCostModule.calculateMonthlyWorkloadCost;
    let callCount = 0;

    vi.spyOn(
      monthlyCostModule,
      "calculateMonthlyWorkloadCost"
    ).mockImplementation((input) => {
      callCount += 1;
      // First 2 calls happen inside evaluateModelDowngrades (gpt-6.2-sol & gpt-6-luna);
      // 3rd call is primary allocation inside evaluateModelRoutingScenario.
      if (callCount === 3) {
        throw new RangeError("Simulated primary allocation failure");
      }
      return realCalc(input);
    });

    const scenario = evaluateModelRoutingScenario({
      baseline,
      secondaryModelId: "gpt-6.2-sol",
      routedSharePercent: 50,
    });

    expect(scenario.status).toBe("calculation_error");
    if (scenario.status === "calculation_error") {
      expect(scenario.errorMessage).toContain(
        "Simulated primary allocation failure"
      );
    }
  });
});
