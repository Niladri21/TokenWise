import { describe, expect, it } from "vitest";
import { findModelByProviderAndId } from "@/lib/model-catalog/catalog";
import {
  findTaskQualityPlacement,
  meetsTaskQualityRequirement,
  TASK_QUALITY_PLACEMENTS,
  taskQualityPlacementSchema,
} from "@/lib/model-catalog/task-quality-tiers";
import type { QualityRequirement, TaskType } from "@/types";

describe("TASK_QUALITY_PLACEMENTS", () => {
  it("contains exactly 28 verified placements reconciled with MODEL_TIERS.md", () => {
    expect(TASK_QUALITY_PLACEMENTS).toHaveLength(28);

    const independentCount = TASK_QUALITY_PLACEMENTS.filter(
      (p) => p.evidenceType === "independent_benchmark"
    ).length;
    const providerCount = TASK_QUALITY_PLACEMENTS.filter(
      (p) => p.evidenceType === "provider_documented"
    ).length;

    expect(independentCount).toBe(13);
    expect(providerCount).toBe(15);

    const countsByTask: Record<TaskType, number> = {
      code_generation: 0,
      agentic_multi_step: 0,
      chat: 0,
      rag_qa: 0,
      classification_extraction: 0,
      summarization: 0,
    };

    for (const placement of TASK_QUALITY_PLACEMENTS) {
      countsByTask[placement.taskType] += 1;
    }

    expect(countsByTask).toEqual({
      code_generation: 11,
      agentic_multi_step: 2,
      chat: 9,
      rag_qa: 2,
      classification_extraction: 4,
      summarization: 0,
    });
  });

  it("passes Zod schema validation with valid HTTPS URLs, real calendar dates, and zero provider-documented frontier entries", () => {
    for (const placement of TASK_QUALITY_PLACEMENTS) {
      const parsed = taskQualityPlacementSchema.safeParse(placement);
      expect(
        parsed.success,
        `Placement ${placement.provider}/${placement.modelId}/${placement.taskType} failed validation: ${
          parsed.success ? "" : JSON.stringify(parsed.error.issues)
        }`
      ).toBe(true);

      if (placement.evidenceType === "provider_documented") {
        expect(placement.qualityTier).not.toBe("frontier");
      }
    }

    // Confirm schema itself rejects a provider_documented frontier placement and invalid dates/URLs
    expect(
      taskQualityPlacementSchema.safeParse({
        provider: "openai",
        modelId: "gpt-6.2-sol",
        taskType: "code_generation",
        qualityTier: "frontier",
        evidenceType: "provider_documented",
        evidenceName: "Invalid claim",
        sourceUrl: "https://developers.openai.com/api/docs/models",
        checkedDate: "2026-12-19",
        rationale: "Should fail",
        limitations: "Should fail",
      }).success
    ).toBe(false);

    expect(
      taskQualityPlacementSchema.safeParse({
        provider: "openai",
        modelId: "gpt-6.2-sol",
        taskType: "code_generation",
        qualityTier: "good_enough",
        evidenceType: "provider_documented",
        evidenceName: "Bad date",
        sourceUrl: "http://insecure.example.com",
        checkedDate: "2026-02-30",
        rationale: "Should fail",
        limitations: "Should fail",
      }).success
    ).toBe(false);
  });

  it("references only active models in MODEL_CATALOG with no duplicate (provider, modelId, taskType) keys", () => {
    const seen = new Set<string>();

    for (const placement of TASK_QUALITY_PLACEMENTS) {
      const key = `${placement.provider}:${placement.modelId.toLowerCase()}:${placement.taskType}`;
      expect(seen.has(key), `Duplicate placement key: ${key}`).toBe(false);
      seen.add(key);

      const catalogEntry = findModelByProviderAndId(
        placement.provider,
        placement.modelId
      );
      expect(
        catalogEntry,
        `Referenced model ${placement.provider}/${placement.modelId} not found in MODEL_CATALOG`
      ).toBeDefined();
      expect(catalogEntry?.isActive).toBe(true);
    }
  });

  it("includes deepseek-flash agentic_multi_step evidence (recording known catalog.ts supportedTasks follow-up)", () => {
    const placement = findTaskQualityPlacement(
      "deepseek",
      "deepseek-flash",
      "agentic_multi_step"
    );
    expect(placement).toBeDefined();
    expect(placement?.evidenceType).toBe("provider_documented");
    expect(placement?.qualityTier).toBe("cheapest_that_works");
  });
});

describe("findTaskQualityPlacement", () => {
  it("matches exact provider, modelId, and taskType with whitespace and case normalization", () => {
    const placement = findTaskQualityPlacement(
      "google_gemini",
      "  GEMINI-4-NEON  ",
      "code_generation"
    );
    expect(placement).toBeDefined();
    expect(placement?.qualityTier).toBe("frontier");
    expect(placement?.evidenceType).toBe("independent_benchmark");
  });

  it("returns undefined for wrong provider, empty ID, or unverified model/task combinations", () => {
    // Wrong provider
    expect(
      findTaskQualityPlacement("anthropic", "gpt-6.3-astra", "code_generation")
    ).toBeUndefined();

    // Empty / whitespace model ID
    expect(
      findTaskQualityPlacement("openai", "   ", "chat")
    ).toBeUndefined();

    // Unverified combinations (must never fall back to commercial tier or supportedTasks)
    expect(
      findTaskQualityPlacement("openai", "gpt-6.3-astra", "summarization")
    ).toBeUndefined();
    expect(
      findTaskQualityPlacement("deepseek", "deepseek-v4-pro", "code_generation")
    ).toBeUndefined();
    expect(
      findTaskQualityPlacement(
        "openai",
        "gpt-6.3-astra",
        "agentic_multi_step"
      )
    ).toBeUndefined();
  });
});

describe("meetsTaskQualityRequirement", () => {
  it("enforces all nine (placementTier × requiredQuality) combinations", () => {
    const cases: Array<[QualityRequirement, QualityRequirement, boolean]> = [
      ["frontier", "frontier", true],
      ["good_enough", "frontier", false],
      ["cheapest_that_works", "frontier", false],
      ["frontier", "good_enough", true],
      ["good_enough", "good_enough", true],
      ["cheapest_that_works", "good_enough", false],
      ["frontier", "cheapest_that_works", true],
      ["good_enough", "cheapest_that_works", true],
      ["cheapest_that_works", "cheapest_that_works", true],
    ];

    for (const [placementTier, requiredQuality, expected] of cases) {
      expect(
        meetsTaskQualityRequirement(placementTier, requiredQuality),
        `placement=${placementTier}, required=${requiredQuality}`
      ).toBe(expected);
    }
  });
});
