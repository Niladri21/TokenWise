import { describe, expect, it } from "vitest";
import {
  MODEL_CATALOG,
  findModelByProviderAndId,
} from "@/lib/model-catalog/catalog";
import { modelCatalogEntrySchema } from "@/lib/schemas/model-catalog.schema";

describe("MODEL_CATALOG", () => {
  it("is non-empty and every entry passes modelCatalogEntrySchema", () => {
    expect(MODEL_CATALOG.length).toBeGreaterThan(0);

    for (const entry of MODEL_CATALOG) {
      const result = modelCatalogEntrySchema.safeParse(entry);
      expect(
        result.success,
        `Catalogue entry ${entry.provider}/${entry.id} failed schema validation: ${
          result.success ? "" : JSON.stringify(result.error.issues)
        }`
      ).toBe(true);
    }
  });

  it("contains no duplicate provider/model ID combinations", () => {
    const seen = new Set<string>();

    for (const entry of MODEL_CATALOG) {
      const key = `${entry.provider}:${entry.id.trim().toLowerCase()}`;
      expect(seen.has(key), `Duplicate catalogue entry detected: ${key}`).toBe(
        false
      );
      seen.add(key);
    }
  });

  it("excludes preview and unverified-context-window models", () => {
    expect(
      findModelByProviderAndId("hosted_open_weight", "qwen/qwen3.8-27b")
    ).toBeUndefined();
    expect(
      findModelByProviderAndId("google_gemini", "gemini-3.8-flash")
    ).toBeUndefined();
  });

  it("preserves optional pricing features accurately across providers", () => {
    // OpenAI: long-context pricing + published short-context batch cache rates
    const astra = findModelByProviderAndId("openai", "gpt-6.3-astra");
    expect(astra?.pricing.batchStacksWithCaching).toBe(true);
    expect(astra?.pricing.batchCachedInputPricePerMillion).toBe(0.2);
    expect(astra?.pricing.longContextPricing?.thresholdInputTokens).toBe(
      272_000
    );
    expect(astra?.pricing.longContextPricing?.rates.outputPricePerMillion).toBe(
      80.0
    );
    expect(
      astra?.pricing.longContextPricing?.batchInputPricePerMillion
    ).toBeUndefined();

    // Anthropic: Haiku 5.5 long-context tier with verified batch rates
    const haiku = findModelByProviderAndId("anthropic", "claude-haiku-5-5");
    expect(haiku?.pricing.batchStacksWithCaching).toBe(true);
    expect(haiku?.pricing.longContextPricing?.thresholdInputTokens).toBe(
      100_000
    );
    expect(haiku?.pricing.longContextPricing?.batchInputPricePerMillion).toBe(
      0.25
    );
    expect(haiku?.pricing.longContextPricing?.batchOutputPricePerMillion).toBe(
      1.25
    );

    // Google Gemini: scheduled validUntil without invented stacking
    const carbon = findModelByProviderAndId("google_gemini", "gemini-4-carbon");
    expect(carbon?.pricing.validUntil).toBe("2027-01-11");
    expect(carbon?.pricing.batchStacksWithCaching).toBeUndefined();

    // Mistral: no invented batch or unverified caching discounts
    const mistralSmall = findModelByProviderAndId(
      "mistral",
      "mistral-small-2603"
    );
    expect(mistralSmall?.pricing.cachedInputPricePerMillion).toBeUndefined();
    expect(mistralSmall?.pricing.batchInputPricePerMillion).toBeUndefined();
    expect(mistralSmall?.pricing.batchOutputPricePerMillion).toBeUndefined();

    // DeepSeek: UTC time-dependent schedule with Chinese public holidays exclusion
    const deepseekPro = findModelByProviderAndId("deepseek", "deepseek-v4-pro");
    expect(deepseekPro?.pricing.timeDependentSchedule?.timezone).toBe("UTC");
    expect(
      deepseekPro?.pricing.timeDependentSchedule?.peakPeriods
    ).toHaveLength(2);
    expect(
      deepseekPro?.pricing.timeDependentSchedule?.holidayExclusionPolicy
        .calendar
    ).toBe("cn_public_holidays");
    expect(deepseekPro?.pricing.batchInputPricePerMillion).toBeUndefined();

    const deepseekFlash = findModelByProviderAndId(
      "deepseek",
      "deepseek-flash"
    );
    expect(deepseekFlash?.supportedTasks).toContain("agentic_multi_step");

    // Groq (hosted_open_weight): explicit non-stacking batch & caching
    const gptOss120b = findModelByProviderAndId(
      "hosted_open_weight",
      "openai/gpt-oss-120b"
    );
    expect(gptOss120b?.pricing.batchStacksWithCaching).toBe(false);
    expect(gptOss120b?.pricing.batchInputPricePerMillion).toBe(0.165);
    expect(gptOss120b?.pricing.batchOutputPricePerMillion).toBe(0.355);
  });
});

describe("findModelByProviderAndId", () => {
  it("matches exact provider and model ID", () => {
    const model = findModelByProviderAndId("openai", "gpt-6.2-sol");
    expect(model).toBeDefined();
    expect(model?.displayName).toBe("GPT-6.2 Sol");
    expect(model?.tier).toBe("mid_tier");
  });

  it("normalizes surrounding whitespace and casing", () => {
    const model = findModelByProviderAndId("anthropic", "  CLAUDE-SONNET-5-5  ");
    expect(model).toBeDefined();
    expect(model?.id).toBe("claude-sonnet-5-5");
  });

  it("returns undefined for an unknown or empty model ID", () => {
    expect(findModelByProviderAndId("openai", "gpt-99-unknown")).toBeUndefined();
    expect(findModelByProviderAndId("openai", "   ")).toBeUndefined();
    expect(findModelByProviderAndId("openai", "")).toBeUndefined();
  });

  it("returns undefined when the model ID belongs to a different provider", () => {
    expect(
      findModelByProviderAndId("anthropic", "gpt-6.2-sol")
    ).toBeUndefined();
    expect(
      findModelByProviderAndId("openai", "openai/gpt-oss-120b")
    ).toBeUndefined();
  });

  it("never performs fuzzy or prefix matching", () => {
    expect(findModelByProviderAndId("openai", "gpt-6.2")).toBeUndefined();
    expect(findModelByProviderAndId("mistral", "mistral-large")).toBeUndefined();
  });
});
