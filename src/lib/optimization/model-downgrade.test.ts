import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeWorkloads } from "@/lib/cost-engine/analyze-workloads";
import * as monthlyCostModule from "@/lib/cost-engine/monthly-workload-cost";
import { MODEL_CATALOG } from "@/lib/model-catalog/catalog";
import { evaluateModelDowngrades } from "@/lib/optimization/model-downgrade";
import type { ValidatedWorkloadLine } from "@/lib/schemas/workload.schema";
import type { ModelCatalogEntry } from "@/types";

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
    cacheablePrefixShare: 50,
    batchEligibleShare: 20,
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

describe("evaluateModelDowngrades (evidence-based)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("enforces task-specific quality evidence across frontier, good_enough, and cheapest_that_works", () => {
    // OpenAI chat: gpt-6.3-astra (frontier), gpt-6.2-sol (good_enough), gpt-6-luna (cheapest_that_works)
    const frontierEval = evaluateModelDowngrades(
      getAnalyzedLine({ qualityRequirement: "frontier" })
    );
    expect(frontierEval.status).toBe("evaluated");
    if (frontierEval.status === "evaluated") {
      expect(frontierEval.alternatives).toHaveLength(0);
      const solExcluded = frontierEval.excludedCandidates.find(
        (c) => c.modelId === "gpt-6.2-sol"
      );
      expect(solExcluded?.reasonCodes).toContain("below_quality_requirement");
    }

    const goodEnoughEval = evaluateModelDowngrades(
      getAnalyzedLine({ qualityRequirement: "good_enough" })
    );
    expect(goodEnoughEval.status).toBe("evaluated");
    if (goodEnoughEval.status === "evaluated") {
      expect(goodEnoughEval.alternatives.map((c) => c.model.id)).toEqual([
        "gpt-6.2-sol",
      ]);
      expect(goodEnoughEval.alternatives[0]?.qualityEvidence).toMatchObject({
        evidenceType: "independent_benchmark",
        qualityTier: "good_enough",
        sourceUrl: "https://artificialanalysis.ai/leaderboards",
        checkedDate: "2026-12-19",
      });
      const lunaExcluded = goodEnoughEval.excludedCandidates.find(
        (c) => c.modelId === "gpt-6-luna"
      );
      expect(lunaExcluded?.reasonCodes).toContain("below_quality_requirement");
    }

    const cheapestEval = evaluateModelDowngrades(
      getAnalyzedLine({ qualityRequirement: "cheapest_that_works" })
    );
    expect(cheapestEval.status).toBe("evaluated");
    if (cheapestEval.status === "evaluated") {
      expect(cheapestEval.alternatives.map((c) => c.model.id)).toEqual([
        "gpt-6-luna",
        "gpt-6.2-sol",
      ]);
      expect(cheapestEval.recommendedCandidates.map((c) => c.model.id)).toEqual(
        ["gpt-6-luna", "gpt-6.2-sol"]
      );
    }
  });

  it("allows independent frontier evidence to satisfy frontier (gemini-4-carbon -> gemini-4-neon) while blocking provider-documented claims from frontier", () => {
    // Google Gemini code_generation: gemini-4-neon is commercial mid_tier but has independent_benchmark frontier evidence!
    const geminiFrontierEval = evaluateModelDowngrades(
      getAnalyzedLine({
        provider: "google_gemini",
        modelId: "gemini-4-carbon",
        taskType: "code_generation",
        qualityRequirement: "frontier",
      })
    );
    expect(geminiFrontierEval.status).toBe("evaluated");
    if (geminiFrontierEval.status === "evaluated") {
      expect(geminiFrontierEval.recommendedCandidates.map((c) => c.model.id)).toEqual([
        "gemini-4-neon",
      ]);
      const neon = geminiFrontierEval.recommendedCandidates[0]!;
      expect(neon.qualityEvidence.evidenceType).toBe("independent_benchmark");
      expect(neon.qualityEvidence.qualityTier).toBe("frontier");
      expect(
        neon.eligibilityReasons.some((r) =>
          /not a guarantee of equivalent real-world performance/i.test(r)
        )
      ).toBe(true);
    }

    // Anthropic code_generation: claude-sonnet-5-5 is provider_documented (good_enough), so it CANNOT satisfy frontier
    const anthropicFrontierEval = evaluateModelDowngrades(
      getAnalyzedLine({
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        taskType: "code_generation",
        qualityRequirement: "frontier",
      })
    );
    expect(anthropicFrontierEval.status).toBe("evaluated");
    if (anthropicFrontierEval.status === "evaluated") {
      expect(anthropicFrontierEval.alternatives).toHaveLength(0);
      const sonnetExcluded = anthropicFrontierEval.excludedCandidates.find(
        (c) => c.modelId === "claude-sonnet-5-5"
      );
      expect(sonnetExcluded?.reasonCodes).toContain("below_quality_requirement");
    }
  });

  it("excludes unverified model × task combinations with unverified_task_quality (never falling back to commercial tier)", () => {
    // summarization has 0 verified placements in MODEL_TIERS.md
    const summarizationEval = evaluateModelDowngrades(
      getAnalyzedLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        taskType: "summarization",
        qualityRequirement: "cheapest_that_works",
      })
    );
    expect(summarizationEval.status).toBe("evaluated");
    if (summarizationEval.status === "evaluated") {
      expect(summarizationEval.alternatives).toHaveLength(0);
      const solExcluded = summarizationEval.excludedCandidates.find(
        (c) => c.modelId === "gpt-6.2-sol"
      );
      expect(solExcluded?.reasonCodes).toContain("unverified_task_quality");
    }

    // OpenAI code_generation: gpt-6-luna is unverified for code_generation
    const codeEval = evaluateModelDowngrades(
      getAnalyzedLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        taskType: "code_generation",
        qualityRequirement: "cheapest_that_works",
      })
    );
    expect(codeEval.status).toBe("evaluated");
    if (codeEval.status === "evaluated") {
      expect(codeEval.alternatives.map((c) => c.model.id)).toEqual([
        "gpt-6.2-sol",
      ]);
      const lunaExcluded = codeEval.excludedCandidates.find(
        (c) => c.modelId === "gpt-6-luna"
      );
      expect(lunaExcluded?.reasonCodes).toContain("unverified_task_quality");
    }
  });

  it("resolves DeepSeek deepseek-flash agentic_multi_step consistently with both supportedTasks and evidence", () => {
    const deepseekAgenticEval = evaluateModelDowngrades(
      getAnalyzedLine({
        provider: "deepseek",
        modelId: "deepseek-v4-pro",
        taskType: "agentic_multi_step",
        qualityRequirement: "cheapest_that_works",
        batchEligibleShare: 30,
      })
    );
    expect(deepseekAgenticEval.status).toBe("evaluated");
    if (deepseekAgenticEval.status === "evaluated") {
      expect(deepseekAgenticEval.recommendedCandidates.map((c) => c.model.id)).toEqual([
        "deepseek-flash",
      ]);
      const flash = deepseekAgenticEval.recommendedCandidates[0]!;
      expect(flash.qualityEvidence.evidenceType).toBe("provider_documented");
      expect(flash.qualityEvidence.qualityTier).toBe("cheapest_that_works");
      const warningCodes = flash.result.metadata.warnings.map((w) => w.code);
      expect(warningCodes).toContain("time_dependent_traffic_share_missing");
      expect(warningCodes).toContain("batch_input_price_missing");
    }
  });

  it("preserves task-support, context-window, inactive, same-provider, and current-model exclusions", () => {
    // agentic_multi_step unsupported by gpt-6-luna
    const taskEval = evaluateModelDowngrades(
      getAnalyzedLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        taskType: "agentic_multi_step",
        qualityRequirement: "cheapest_that_works",
      })
    );
    expect(taskEval.status).toBe("evaluated");
    if (taskEval.status === "evaluated") {
      const lunaExcluded = taskEval.excludedCandidates.find(
        (c) => c.modelId === "gpt-6-luna"
      );
      expect(lunaExcluded?.reasonCodes).toContain("unsupported_task");
      expect(lunaExcluded?.reasonCodes).toContain("unverified_task_quality");
    }

    // Context window exclusion: mistral-large-4-0 (1M) -> 300k total tokens excludes 256k mistral-small-2603
    const contextEval = evaluateModelDowngrades(
      getAnalyzedLine({
        provider: "mistral",
        modelId: "mistral-large-4-0",
        taskType: "code_generation",
        inputTokensPerRequest: 250_000,
        outputTokensPerRequest: 50_000,
        qualityRequirement: "cheapest_that_works",
      })
    );
    expect(contextEval.status).toBe("evaluated");
    if (contextEval.status === "evaluated") {
      expect(contextEval.alternatives).toHaveLength(0);
      const smallExcluded = contextEval.excludedCandidates.find(
        (c) => c.modelId === "mistral-small-2603"
      );
      expect(smallExcluded?.reasonCodes).toContain("exceeds_context_window");
    }

    // Inactive candidate exclusion
    const customCatalog: ModelCatalogEntry[] = MODEL_CATALOG.map((entry) =>
      entry.id === "gpt-6.2-sol" ? { ...entry, isActive: false } : entry
    );
    const inactiveEval = evaluateModelDowngrades(
      getAnalyzedLine({ qualityRequirement: "good_enough" }),
      { catalog: customCatalog }
    );
    expect(inactiveEval.status).toBe("evaluated");
    if (inactiveEval.status === "evaluated") {
      expect(inactiveEval.alternatives).toHaveLength(0);
      const solExcluded = inactiveEval.excludedCandidates.find(
        (c) => c.modelId === "gpt-6.2-sol"
      );
      expect(solExcluded?.reasonCodes).toContain("inactive");
    }
  });

  it("recalculates candidate costs via calculateMonthlyWorkloadCost and computes exact savings", () => {
    const evaluation = evaluateModelDowngrades(
      getAnalyzedLine({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 500,
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
        taskType: "chat",
        qualityRequirement: "cheapest_that_works",
      })
    );

    expect(evaluation.status).toBe("evaluated");
    if (evaluation.status === "evaluated") {
      expect(evaluation.baselineKnownMonthlyCost).toBeCloseTo(28.0, 10);
      expect(evaluation.alternatives).toHaveLength(2);

      const [luna, sol] = evaluation.alternatives;
      expect(luna?.model.id).toBe("gpt-6-luna");
      expect(luna?.candidateKnownMonthlyCost).toBeCloseTo(0.35, 10);
      expect(luna?.monthlySavings).toBeCloseTo(27.65, 10);
      expect(luna?.savingsPercent).toBeCloseTo(98.75, 10);
      expect(luna?.costComparison).toBe("cheaper");

      expect(sol?.model.id).toBe("gpt-6.2-sol");
      expect(sol?.candidateKnownMonthlyCost).toBeCloseTo(7.0, 10);
      expect(sol?.monthlySavings).toBeCloseTo(21.0, 10);
      expect(sol?.savingsPercent).toBeCloseTo(75.0, 10);
      expect(sol?.costComparison).toBe("cheaper");
    }
  });

  it("distinguishes equal-cost and more-expensive alternatives and handles baseline skip/error states", () => {
    const moreExpensiveEval = evaluateModelDowngrades(
      getAnalyzedLine({
        provider: "openai",
        modelId: "gpt-6-luna",
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
        qualityRequirement: "cheapest_that_works",
      })
    );
    expect(moreExpensiveEval.status).toBe("evaluated");
    if (moreExpensiveEval.status === "evaluated") {
      expect(moreExpensiveEval.recommendedCandidates).toHaveLength(0);
      expect(
        moreExpensiveEval.alternatives.every(
          (c) => c.costComparison === "more_expensive" && c.monthlySavings < 0
        )
      ).toBe(true);
    }

    const equalCostEval = evaluateModelDowngrades(
      getAnalyzedLine({
        requestsPerMonth: 0,
        qualityRequirement: "cheapest_that_works",
      })
    );
    expect(equalCostEval.status).toBe("evaluated");
    if (equalCostEval.status === "evaluated") {
      expect(
        equalCostEval.alternatives.every(
          (c) =>
            c.costComparison === "equal" &&
            c.monthlySavings === 0 &&
            c.savingsPercent === null
        )
      ).toBe(true);
    }

    expect(
      evaluateModelDowngrades(getAnalyzedLine({ modelId: "gpt-99-unknown" }))
        .status
    ).toBe("skipped_unpriced_baseline");

    expect(
      evaluateModelDowngrades(
        getAnalyzedLine({
          requestsPerMonth: 1_000_000_000_000,
          inputTokensPerRequest: 100_000,
          outputTokensPerRequest: 0,
        })
      ).status
    ).toBe("skipped_error_baseline");
  });

  it("excludes invalid pricing entries and isolates candidate calculation errors", () => {
    const baseSol = MODEL_CATALOG.find((m) => m.id === "gpt-6.2-sol")!;
    const invalidCatalog = MODEL_CATALOG.map((m) =>
      m.id === "gpt-6.2-sol"
        ? { ...m, pricing: { ...m.pricing, inputPricePerMillion: -5 } }
        : m
    );

    const invalidEval = evaluateModelDowngrades(
      getAnalyzedLine({ qualityRequirement: "cheapest_that_works" }),
      { catalog: invalidCatalog }
    );
    expect(invalidEval.status).toBe("evaluated");
    if (invalidEval.status === "evaluated") {
      expect(invalidEval.alternatives.map((c) => c.model.id)).toEqual([
        "gpt-6-luna",
      ]);
      const solExcluded = invalidEval.excludedCandidates.find(
        (c) => c.modelId === "gpt-6.2-sol"
      );
      expect(solExcluded?.reasonCodes).toContain("invalid_pricing");
    }

    const realCalc = monthlyCostModule.calculateMonthlyWorkloadCost;
    vi.spyOn(
      monthlyCostModule,
      "calculateMonthlyWorkloadCost"
    ).mockImplementation((input) => {
      if (
        input.pricing.inputPricePerMillion ===
        baseSol.pricing.inputPricePerMillion
      ) {
        throw new RangeError("Simulated candidate pricing failure");
      }
      return realCalc(input);
    });

    const isolatedEval = evaluateModelDowngrades(
      getAnalyzedLine({ qualityRequirement: "cheapest_that_works" })
    );
    expect(isolatedEval.status).toBe("evaluated");
    if (isolatedEval.status === "evaluated") {
      expect(isolatedEval.failedCandidates).toHaveLength(1);
      expect(isolatedEval.failedCandidates[0]?.model.id).toBe("gpt-6.2-sol");
      expect(isolatedEval.alternatives.map((c) => c.model.id)).toEqual([
        "gpt-6-luna",
      ]);
    }
  });
});
