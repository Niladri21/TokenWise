import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeWorkloads } from "@/lib/cost-engine/analyze-workloads";
import * as monthlyCostModule from "@/lib/cost-engine/monthly-workload-cost";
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

describe("analyzeWorkloads", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("calculates a single verified workload line using calculateMonthlyWorkloadCost", () => {
    // gpt-6.2-sol: $2.00/1M input, $10.00/1M output
    // 1,000 req * 1,000 in = 1M in ($2.00); 1,000 req * 500 out = 0.5M out ($5.00) -> $7.00
    const analysis = analyzeWorkloads([makeLine()]);

    expect(analysis.lines).toHaveLength(1);
    const line = analysis.lines[0];
    expect(line?.status).toBe("calculated");
    if (line?.status === "calculated") {
      expect(line.lineId).toBe("line-1");
      expect(line.model.id).toBe("gpt-6.2-sol");
      expect(line.result.tokens.monthlyInputTokens).toBe(1_000_000);
      expect(line.result.tokens.monthlyOutputTokens).toBe(500_000);
      expect(line.result.costs.totalInputCost).toBeCloseTo(2.0, 10);
      expect(line.result.costs.totalOutputCost).toBeCloseTo(5.0, 10);
      expect(line.result.costs.totalKnownMonthlyCost).toBeCloseTo(7.0, 10);
    }

    expect(analysis.aggregate.totalKnownMonthlySpend).toBeCloseTo(7.0, 10);
    expect(analysis.aggregate.totalKnownMonthlyInputCost).toBeCloseTo(2.0, 10);
    expect(analysis.aggregate.totalKnownMonthlyOutputCost).toBeCloseTo(5.0, 10);
    expect(analysis.aggregate.tokens.monthlyTotalTokens).toBe(1_500_000);
    expect(analysis.aggregate.calculatedLineCount).toBe(1);
    expect(analysis.aggregate.unpricedLineCount).toBe(0);
    expect(analysis.aggregate.errorLineCount).toBe(0);
    expect(analysis.aggregate.isPartial).toBe(false);
  });

  it("aggregates multiple verified workloads accurately across buckets and tokens", () => {
    // Line 1: gpt-6.2-sol ($2 in / $10 out / $0.10 cached / $1 batch in / $5 batch out / $0.05 batch cached)
    // 1M in, 0.5M out, 50% cache, 50% batch ->
    // sync in: 500k -> 250k cached ($0.025) + 250k uncached ($0.50)
    // batch in: 500k -> 250k batch cached ($0.0125) + 250k batch uncached ($0.25)
    // sync out: 250k ($2.50), batch out: 250k ($1.25)
    // Line 1 total = $4.5375
    const line1 = makeLine({
      id: "line-openai",
      provider: "openai",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 1_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 500,
      cacheablePrefixShare: 50,
      batchEligibleShare: 50,
    });

    // Line 2: mistral-small-2603 ($0.15 in / $0.60 out, no caching/batch)
    // 2M in ($0.30), 1M out ($0.60) -> $0.90
    const line2 = makeLine({
      id: "line-mistral",
      provider: "mistral",
      modelId: "mistral-small-2603",
      requestsPerMonth: 2_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 500,
      cacheablePrefixShare: 0,
      batchEligibleShare: 0,
    });

    const analysis = analyzeWorkloads([line1, line2]);

    expect(analysis.aggregate.calculatedLineCount).toBe(2);
    expect(analysis.aggregate.isPartial).toBe(false);
    expect(analysis.aggregate.tokens.monthlyInputTokens).toBe(3_000_000);
    expect(analysis.aggregate.tokens.monthlyOutputTokens).toBe(1_500_000);
    expect(analysis.aggregate.tokens.monthlyTotalTokens).toBe(4_500_000);
    expect(analysis.aggregate.tokens.syncCachedInputTokens).toBe(250_000);
    expect(analysis.aggregate.tokens.batchCachedInputTokens).toBe(250_000);
    expect(analysis.aggregate.costs.syncCachedInputCost).toBeCloseTo(0.025, 10);
    expect(analysis.aggregate.costs.batchCachedInputCost).toBeCloseTo(
      0.0125,
      10
    );
    expect(analysis.aggregate.totalKnownMonthlySpend).toBeCloseTo(5.4375, 10);
    expect(analysis.aggregate.costs.totalKnownMonthlyCost).toBeCloseTo(
      analysis.aggregate.totalKnownMonthlySpend,
      10
    );
  });

  it("marks unknown model IDs as unpriced_model with isPartial = true", () => {
    const analysis = analyzeWorkloads([
      makeLine({ id: "line-unknown", modelId: "gpt-99-nonexistent" }),
    ]);

    expect(analysis.lines).toHaveLength(1);
    expect(analysis.lines[0]).toMatchObject({
      status: "unpriced_model",
      lineId: "line-unknown",
      provider: "openai",
      modelId: "gpt-99-nonexistent",
    });
    expect(analysis.aggregate.totalKnownMonthlySpend).toBe(0);
    expect(analysis.aggregate.calculatedLineCount).toBe(0);
    expect(analysis.aggregate.unpricedLineCount).toBe(1);
    expect(analysis.aggregate.isPartial).toBe(true);
  });

  it("marks a model ID belonging to another provider as unpriced_model without substituting", () => {
    const analysis = analyzeWorkloads([
      makeLine({
        id: "line-wrong-provider",
        provider: "anthropic",
        modelId: "gpt-6.2-sol",
      }),
    ]);

    expect(analysis.lines[0]?.status).toBe("unpriced_model");
    expect(analysis.aggregate.calculatedLineCount).toBe(0);
    expect(analysis.aggregate.unpricedLineCount).toBe(1);
    expect(analysis.aggregate.isPartial).toBe(true);
  });

  it("handles a mix of calculated and unpriced workloads without blocking valid lines", () => {
    const analysis = analyzeWorkloads([
      makeLine({ id: "line-ok", provider: "openai", modelId: "gpt-6.2-sol" }),
      makeLine({
        id: "line-missing",
        provider: "google_gemini",
        modelId: "gemini-3.8-flash",
      }),
    ]);

    expect(analysis.lines[0]?.status).toBe("calculated");
    expect(analysis.lines[1]?.status).toBe("unpriced_model");
    expect(analysis.aggregate.totalLineCount).toBe(2);
    expect(analysis.aggregate.calculatedLineCount).toBe(1);
    expect(analysis.aggregate.unpricedLineCount).toBe(1);
    expect(analysis.aggregate.errorLineCount).toBe(0);
    expect(analysis.aggregate.totalKnownMonthlySpend).toBeCloseTo(7.0, 10);
    expect(analysis.aggregate.isPartial).toBe(true);
  });

  it("isolates a calculation_error on one line so other lines still calculate", () => {
    // Line 1 overflows monthlyInputTokens safe integer inside calculateWorkloadCost
    const overflowLine = makeLine({
      id: "line-overflow",
      provider: "openai",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 1_000_000_000_000,
      inputTokensPerRequest: 100_000,
      outputTokensPerRequest: 0,
    });
    const validLine = makeLine({
      id: "line-valid",
      provider: "openai",
      modelId: "gpt-6.2-sol",
    });

    const analysis = analyzeWorkloads([overflowLine, validLine]);

    expect(analysis.lines[0]?.status).toBe("calculation_error");
    if (analysis.lines[0]?.status === "calculation_error") {
      expect(analysis.lines[0].lineId).toBe("line-overflow");
      expect(analysis.lines[0].errorMessage).toContain("maximum safe integer");
      expect(analysis.lines[0].errorMessage).not.toContain("\n    at ");
    }

    expect(analysis.lines[1]?.status).toBe("calculated");
    expect(analysis.aggregate.calculatedLineCount).toBe(1);
    expect(analysis.aggregate.errorLineCount).toBe(1);
    expect(analysis.aggregate.totalKnownMonthlySpend).toBeCloseTo(7.0, 10);
    expect(analysis.aggregate.isPartial).toBe(true);
  });

  it("returns a valid zero-valued non-partial aggregate for empty input", () => {
    const analysis = analyzeWorkloads([]);

    expect(analysis.lines).toEqual([]);
    expect(analysis.aggregate).toMatchObject({
      totalKnownMonthlySpend: 0,
      totalKnownMonthlyInputCost: 0,
      totalKnownMonthlyOutputCost: 0,
      totalLineCount: 0,
      calculatedLineCount: 0,
      unpricedLineCount: 0,
      errorLineCount: 0,
      isPartial: false,
    });
    expect(analysis.aggregate.tokens.monthlyTotalTokens).toBe(0);
    expect(analysis.aggregate.costs.totalKnownMonthlyCost).toBe(0);
  });

  it("preserves calculator warnings and metadata (DeepSeek time-dependent fallback & Mistral missing discounts)", () => {
    const deepseekLine = makeLine({
      id: "line-deepseek",
      provider: "deepseek",
      modelId: "deepseek-v4-pro",
      requestsPerMonth: 1_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 500,
      batchEligibleShare: 25,
    });

    const mistralLine = makeLine({
      id: "line-mistral",
      provider: "mistral",
      modelId: "mistral-small-2603",
      cacheablePrefixShare: 40,
      batchEligibleShare: 30,
    });

    const analysis = analyzeWorkloads([deepseekLine, mistralLine]);

    const ds = analysis.lines[0];
    expect(ds?.status).toBe("calculated");
    if (ds?.status === "calculated") {
      expect(ds.result.metadata.timeDependentApplied).toBe(false);
      expect(ds.result.metadata.holidayStatus).toBe("unknown");
      expect(ds.result.metadata.warnings.map((w) => w.code)).toContain(
        "time_dependent_traffic_share_missing"
      );
      expect(ds.result.metadata.warnings.map((w) => w.code)).toContain(
        "batch_input_price_missing"
      );
    }

    const ms = analysis.lines[1];
    expect(ms?.status).toBe("calculated");
    if (ms?.status === "calculated") {
      const codes = ms.result.metadata.warnings.map((w) => w.code);
      expect(codes).toContain("cached_input_price_missing");
      expect(codes).toContain("batch_input_price_missing");
      expect(codes).toContain("batch_output_price_missing");
    }
  });

  it("preserves long-context pricing metadata when triggered", () => {
    const longContextLine = makeLine({
      id: "line-haiku-lc",
      provider: "anthropic",
      modelId: "claude-haiku-5-5",
      requestsPerMonth: 10,
      inputTokensPerRequest: 120_000, // strictly above 100,000 threshold
      outputTokensPerRequest: 1_000,
    });

    const analysis = analyzeWorkloads([longContextLine]);
    const line = analysis.lines[0];
    expect(line?.status).toBe("calculated");
    if (line?.status === "calculated") {
      expect(line.result.metadata.isLongContextTriggered).toBe(true);
      expect(line.result.metadata.appliedContextTier).toBe("long_context");
      expect(line.result.metadata.longContextThresholdInputTokens).toBe(
        100_000
      );
      // 1.2M input * $0.50 + 0.01M output * $2.50 = $0.60 + $0.025 = $0.625
      expect(line.result.costs.totalKnownMonthlyCost).toBeCloseTo(0.625, 10);
    }
  });

  it("rejects unsafe aggregate token sums with RangeError instead of silently returning inaccurate values", () => {
    // Each line is individually within Number.MAX_SAFE_INTEGER (~5e15),
    // but summing both lines exceeds Number.MAX_SAFE_INTEGER (~9.007e15).
    const hugeLine1 = makeLine({
      id: "huge-1",
      provider: "openai",
      modelId: "gpt-6-luna",
      requestsPerMonth: 5_000_000_000_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 0,
    });
    const hugeLine2 = makeLine({
      id: "huge-2",
      provider: "openai",
      modelId: "gpt-6-luna",
      requestsPerMonth: 5_000_000_000_000,
      inputTokensPerRequest: 1_000,
      outputTokensPerRequest: 0,
    });

    expect(() => analyzeWorkloads([hugeLine1, hugeLine2])).toThrow(RangeError);
  });

  it("treats a non-finite calculator result as calculation_error rather than silently converting to zero", () => {
    vi.spyOn(monthlyCostModule, "calculateMonthlyWorkloadCost").mockReturnValueOnce(
      {
        tokens: {
          monthlyInputTokens: 1_000,
          monthlyOutputTokens: 500,
          monthlyTotalTokens: 1_500,
          syncUncachedInputTokens: 1_000,
          syncCachedInputTokens: 0,
          batchUncachedInputTokens: 0,
          batchCachedInputTokens: 0,
          syncOutputTokens: 500,
          batchOutputTokens: 0,
        },
        costs: {
          syncUncachedInputCost: Number.NaN,
          syncCachedInputCost: 0,
          batchUncachedInputCost: 0,
          batchCachedInputCost: 0,
          syncOutputCost: 0,
          batchOutputCost: 0,
          totalInputCost: Number.NaN,
          totalOutputCost: 0,
          totalKnownMonthlyCost: Number.NaN,
        },
        metadata: {
          appliedContextTier: "standard",
          isLongContextTriggered: false,
          longContextThresholdInputTokens: null,
          timeDependentApplied: false,
          peakTrafficShare: null,
          peakTrafficShareAdjustedForHolidays: null,
          peakRequests: null,
          offPeakRequests: null,
          peakInputTokens: null,
          offPeakInputTokens: null,
          peakOutputTokens: null,
          offPeakOutputTokens: null,
          holidayStatus: "not_applicable",
          batchApplied: false,
          cachingApplied: false,
          batchCachingStacked: false,
          warnings: [],
        },
      }
    );

    const analysis = analyzeWorkloads([makeLine({ id: "line-nan" })]);
    expect(analysis.lines[0]?.status).toBe("calculation_error");
    expect(analysis.aggregate.errorLineCount).toBe(1);
    expect(analysis.aggregate.calculatedLineCount).toBe(0);
    expect(analysis.aggregate.isPartial).toBe(true);
  });
});
