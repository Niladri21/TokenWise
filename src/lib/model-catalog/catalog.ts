import type {
  DayOfWeek,
  LLMProvider,
  ModelCatalogEntry,
  PeakPricingPeriod,
  TaskType,
} from "@/types";

const ALL_TASKS: TaskType[] = [
  "chat",
  "classification_extraction",
  "summarization",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
];

const BUDGET_GENERAL_TASKS: TaskType[] = [
  "chat",
  "classification_extraction",
  "summarization",
  "code_generation",
  "rag_qa",
];

const LIGHTWEIGHT_TASKS: TaskType[] = [
  "chat",
  "classification_extraction",
  "summarization",
  "rag_qa",
];

const WEEKDAYS: DayOfWeek[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
];

const DEEPSEEK_PEAK_PERIODS: PeakPricingPeriod[] = [
  {
    daysOfWeek: [...WEEKDAYS],
    startTime: "01:00",
    endTime: "04:00",
  },
  {
    daysOfWeek: [...WEEKDAYS],
    startTime: "06:00",
    endTime: "10:00",
  },
];

/**
 * Verified, production-eligible LLM model catalogue transcribed strictly from
 * official provider pricing documented in `PRICING_SOURCES.md` (checked 2026-12-17).
 *
 * Excluded models:
 * - `gemini-3.8-flash` (Google Gemini): verified pricing, but context window is not
 *   yet verified from official model documentation (required by `ModelCatalogEntry`).
 * - `qwen/qwen3.8-27b` (Groq / hosted_open_weight): classified as Preview by Groq.
 */
export const MODEL_CATALOG: readonly ModelCatalogEntry[] = [
  // ---------------------------------------------------------------------------
  // OpenAI
  // ---------------------------------------------------------------------------
  {
    id: "gpt-6.3-astra",
    provider: "openai",
    displayName: "GPT-6.3 Astra",
    tier: "flagship",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 1_050_000,
    pricing: {
      inputPricePerMillion: 8.0,
      outputPricePerMillion: 40.0,
      cachedInputPricePerMillion: 0.4,
      cacheWritePrices: [
        { durationMinutes: 30, pricePerMillion: 10.0 },
        { durationMinutes: 720, pricePerMillion: 20.0 },
      ],
      batchInputPricePerMillion: 4.0,
      batchOutputPricePerMillion: 20.0,
      batchCachedInputPricePerMillion: 0.2,
      batchCacheWritePrices: [
        { durationMinutes: 30, pricePerMillion: 5.0 },
        { durationMinutes: 720, pricePerMillion: 10.0 },
      ],
      batchStacksWithCaching: true,
      longContextPricing: {
        thresholdInputTokens: 272_000,
        rates: {
          inputPricePerMillion: 16.0,
          outputPricePerMillion: 80.0,
          cachedInputPricePerMillion: 0.8,
        },
        cacheWritePrices: [
          { durationMinutes: 30, pricePerMillion: 20.0 },
          { durationMinutes: 720, pricePerMillion: 40.0 },
        ],
      },
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://developers.openai.com/api/docs/pricing",
    },
    isActive: true,
  },
  {
    id: "gpt-6.2-sol",
    provider: "openai",
    displayName: "GPT-6.2 Sol",
    tier: "mid_tier",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 1_050_000,
    pricing: {
      inputPricePerMillion: 2.0,
      outputPricePerMillion: 10.0,
      cachedInputPricePerMillion: 0.1,
      cacheWritePrices: [
        { durationMinutes: 30, pricePerMillion: 2.5 },
        { durationMinutes: 720, pricePerMillion: 5.0 },
      ],
      batchInputPricePerMillion: 1.0,
      batchOutputPricePerMillion: 5.0,
      batchCachedInputPricePerMillion: 0.05,
      batchCacheWritePrices: [
        { durationMinutes: 30, pricePerMillion: 1.25 },
        { durationMinutes: 720, pricePerMillion: 2.5 },
      ],
      batchStacksWithCaching: true,
      longContextPricing: {
        thresholdInputTokens: 272_000,
        rates: {
          inputPricePerMillion: 4.0,
          outputPricePerMillion: 20.0,
          cachedInputPricePerMillion: 0.2,
        },
        cacheWritePrices: [
          { durationMinutes: 30, pricePerMillion: 5.0 },
          { durationMinutes: 720, pricePerMillion: 10.0 },
        ],
      },
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://developers.openai.com/api/docs/pricing",
    },
    isActive: true,
  },
  {
    id: "gpt-6-luna",
    provider: "openai",
    displayName: "GPT-6 Luna",
    tier: "budget",
    supportedTasks: [...BUDGET_GENERAL_TASKS],
    contextWindow: 1_050_000,
    pricing: {
      inputPricePerMillion: 0.1,
      outputPricePerMillion: 0.5,
      cachedInputPricePerMillion: 0.01,
      cacheWritePrices: [
        { durationMinutes: 30, pricePerMillion: 0.125 },
        { durationMinutes: 720, pricePerMillion: 0.25 },
      ],
      batchInputPricePerMillion: 0.05,
      batchOutputPricePerMillion: 0.25,
      batchCachedInputPricePerMillion: 0.005,
      batchCacheWritePrices: [
        { durationMinutes: 30, pricePerMillion: 0.0625 },
        { durationMinutes: 720, pricePerMillion: 0.125 },
      ],
      batchStacksWithCaching: true,
      longContextPricing: {
        thresholdInputTokens: 272_000,
        rates: {
          inputPricePerMillion: 0.2,
          outputPricePerMillion: 1.0,
          cachedInputPricePerMillion: 0.02,
        },
        cacheWritePrices: [
          { durationMinutes: 30, pricePerMillion: 0.25 },
          { durationMinutes: 720, pricePerMillion: 0.5 },
        ],
      },
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://developers.openai.com/api/docs/pricing",
    },
    isActive: true,
  },

  // ---------------------------------------------------------------------------
  // Anthropic
  // ---------------------------------------------------------------------------
  {
    id: "claude-opus-5-5",
    provider: "anthropic",
    displayName: "Claude Opus 5.5",
    tier: "flagship",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 1_000_000,
    pricing: {
      inputPricePerMillion: 4.0,
      outputPricePerMillion: 20.0,
      cachedInputPricePerMillion: 0.2,
      cacheWritePrices: [
        { durationMinutes: 5, pricePerMillion: 5.0 },
        { durationMinutes: 60, pricePerMillion: 8.0 },
      ],
      batchInputPricePerMillion: 2.0,
      batchOutputPricePerMillion: 10.0,
      batchCachedInputPricePerMillion: 0.1,
      batchCacheWritePrices: [
        { durationMinutes: 5, pricePerMillion: 2.5 },
        { durationMinutes: 60, pricePerMillion: 4.0 },
      ],
      batchStacksWithCaching: true,
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    },
    isActive: true,
  },
  {
    id: "claude-sonnet-5-5",
    provider: "anthropic",
    displayName: "Claude Sonnet 5.5",
    tier: "mid_tier",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 1_000_000,
    pricing: {
      inputPricePerMillion: 2.0,
      outputPricePerMillion: 10.0,
      cachedInputPricePerMillion: 0.1,
      cacheWritePrices: [
        { durationMinutes: 5, pricePerMillion: 2.5 },
        { durationMinutes: 60, pricePerMillion: 4.0 },
      ],
      batchInputPricePerMillion: 1.0,
      batchOutputPricePerMillion: 5.0,
      batchCachedInputPricePerMillion: 0.05,
      batchCacheWritePrices: [
        { durationMinutes: 5, pricePerMillion: 1.25 },
        { durationMinutes: 60, pricePerMillion: 2.0 },
      ],
      batchStacksWithCaching: true,
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    },
    isActive: true,
  },
  {
    id: "claude-haiku-5-5",
    provider: "anthropic",
    displayName: "Claude Haiku 5.5",
    tier: "budget",
    supportedTasks: [...BUDGET_GENERAL_TASKS],
    contextWindow: 1_000_000,
    pricing: {
      inputPricePerMillion: 0.1,
      outputPricePerMillion: 0.5,
      cachedInputPricePerMillion: 0.01,
      cacheWritePrices: [
        { durationMinutes: 5, pricePerMillion: 0.125 },
        { durationMinutes: 60, pricePerMillion: 0.2 },
      ],
      batchInputPricePerMillion: 0.05,
      batchOutputPricePerMillion: 0.25,
      batchCachedInputPricePerMillion: 0.005,
      batchCacheWritePrices: [
        { durationMinutes: 5, pricePerMillion: 0.0625 },
        { durationMinutes: 60, pricePerMillion: 0.1 },
      ],
      batchStacksWithCaching: true,
      longContextPricing: {
        thresholdInputTokens: 100_000,
        rates: {
          inputPricePerMillion: 0.5,
          outputPricePerMillion: 2.5,
          cachedInputPricePerMillion: 0.05,
        },
        cacheWritePrices: [
          { durationMinutes: 5, pricePerMillion: 0.625 },
          { durationMinutes: 60, pricePerMillion: 1.0 },
        ],
        batchInputPricePerMillion: 0.25,
        batchOutputPricePerMillion: 1.25,
      },
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    },
    isActive: true,
  },

  // ---------------------------------------------------------------------------
  // Google Gemini
  // ---------------------------------------------------------------------------
  {
    id: "gemini-4-carbon",
    provider: "google_gemini",
    displayName: "Gemini 4 Carbon",
    tier: "flagship",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 1_048_576,
    pricing: {
      inputPricePerMillion: 4.0,
      outputPricePerMillion: 20.0,
      cachedInputPricePerMillion: 0.2,
      batchInputPricePerMillion: 2.0,
      batchOutputPricePerMillion: 10.0,
      currency: "USD",
      effectiveDate: "2026-12-17",
      validUntil: "2027-01-11",
      sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    },
    isActive: true,
  },
  {
    id: "gemini-4-neon",
    provider: "google_gemini",
    displayName: "Gemini 4 Neon",
    tier: "mid_tier",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 1_048_576,
    pricing: {
      inputPricePerMillion: 3.0,
      outputPricePerMillion: 15.0,
      cachedInputPricePerMillion: 0.15,
      batchInputPricePerMillion: 1.5,
      batchOutputPricePerMillion: 7.5,
      currency: "USD",
      effectiveDate: "2026-12-17",
      validUntil: "2027-01-11",
      sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    },
    isActive: true,
  },

  // ---------------------------------------------------------------------------
  // Mistral
  // ---------------------------------------------------------------------------
  {
    id: "mistral-large-4-0",
    provider: "mistral",
    displayName: "Mistral Large 4",
    tier: "flagship",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 1_000_000,
    pricing: {
      inputPricePerMillion: 0.7,
      outputPricePerMillion: 2.1,
      cachedInputPricePerMillion: 0.07,
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://docs.mistral.ai/inference/pricing?currency=usd",
    },
    isActive: true,
  },
  {
    id: "mistral-small-2603",
    provider: "mistral",
    displayName: "Mistral Small 4",
    tier: "mid_tier",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 256_000,
    pricing: {
      inputPricePerMillion: 0.15,
      outputPricePerMillion: 0.6,
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://docs.mistral.ai/inference/pricing?currency=usd",
    },
    isActive: true,
  },
  {
    id: "ministral-3b-2512",
    provider: "mistral",
    displayName: "Ministral 3 3B",
    tier: "budget",
    supportedTasks: [...LIGHTWEIGHT_TASKS],
    contextWindow: 256_000,
    pricing: {
      inputPricePerMillion: 0.1,
      outputPricePerMillion: 0.1,
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://docs.mistral.ai/inference/pricing?currency=usd",
    },
    isActive: true,
  },

  // ---------------------------------------------------------------------------
  // DeepSeek
  // ---------------------------------------------------------------------------
  {
    id: "deepseek-v4-pro",
    provider: "deepseek",
    displayName: "DeepSeek V4 Pro",
    tier: "flagship",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 1_048_576,
    pricing: {
      // Conservative peak rates serve as default/fallback when peak traffic share is unknown.
      inputPricePerMillion: 1.32,
      outputPricePerMillion: 3.96,
      cachedInputPricePerMillion: 0.044,
      timeDependentSchedule: {
        timezone: "UTC",
        peakPeriods: DEEPSEEK_PEAK_PERIODS.map((period) => ({
          ...period,
          daysOfWeek: [...period.daysOfWeek],
        })),
        peakRates: {
          inputPricePerMillion: 1.32,
          outputPricePerMillion: 3.96,
          cachedInputPricePerMillion: 0.044,
        },
        offPeakRates: {
          inputPricePerMillion: 0.66,
          outputPricePerMillion: 1.98,
          cachedInputPricePerMillion: 0.022,
        },
        holidayExclusionPolicy: {
          calendar: "cn_public_holidays",
          excludePeakOnHolidays: true,
          notes:
            "Peak hours apply 01:00–04:00 and 06:00–10:00 UTC Monday–Friday, excluding Chinese public holidays.",
        },
      },
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    },
    isActive: true,
  },
  {
    id: "deepseek-flash",
    provider: "deepseek",
    displayName: "DeepSeek V4.1 Flash",
    tier: "budget",
    // DeepSeek updates document parallel tool calling and OSWorld V2.1 multi-step agent execution.
    supportedTasks: [...ALL_TASKS],
    contextWindow: 1_048_576,
    pricing: {
      // Conservative peak rates serve as default/fallback when peak traffic share is unknown.
      inputPricePerMillion: 0.3,
      outputPricePerMillion: 1.2,
      cachedInputPricePerMillion: 0.006,
      timeDependentSchedule: {
        timezone: "UTC",
        peakPeriods: DEEPSEEK_PEAK_PERIODS.map((period) => ({
          ...period,
          daysOfWeek: [...period.daysOfWeek],
        })),
        peakRates: {
          inputPricePerMillion: 0.3,
          outputPricePerMillion: 1.2,
          cachedInputPricePerMillion: 0.006,
        },
        offPeakRates: {
          inputPricePerMillion: 0.15,
          outputPricePerMillion: 0.6,
          cachedInputPricePerMillion: 0.003,
        },
        holidayExclusionPolicy: {
          calendar: "cn_public_holidays",
          excludePeakOnHolidays: true,
          notes:
            "Peak hours apply 01:00–04:00 and 06:00–10:00 UTC Monday–Friday, excluding Chinese public holidays.",
        },
      },
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing/",
    },
    isActive: true,
  },

  // ---------------------------------------------------------------------------
  // Hosted Open-Weight (Groq)
  // ---------------------------------------------------------------------------
  {
    id: "openai/gpt-oss-120b",
    provider: "hosted_open_weight",
    displayName: "GPT-OSS 120B (Groq)",
    tier: "mid_tier",
    supportedTasks: [...ALL_TASKS],
    contextWindow: 131_072,
    pricing: {
      inputPricePerMillion: 0.33,
      outputPricePerMillion: 0.71,
      cachedInputPricePerMillion: 0.17,
      batchInputPricePerMillion: 0.165,
      batchOutputPricePerMillion: 0.355,
      batchStacksWithCaching: false,
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
    },
    isActive: true,
  },
  {
    id: "openai/gpt-oss-20b",
    provider: "hosted_open_weight",
    displayName: "GPT-OSS 20B (Groq)",
    tier: "budget",
    supportedTasks: [...LIGHTWEIGHT_TASKS],
    contextWindow: 131_072,
    pricing: {
      inputPricePerMillion: 0.17,
      outputPricePerMillion: 0.36,
      cachedInputPricePerMillion: 0.09,
      batchInputPricePerMillion: 0.085,
      batchOutputPricePerMillion: 0.18,
      batchStacksWithCaching: false,
      currency: "USD",
      effectiveDate: "2026-12-17",
      sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b",
    },
    isActive: true,
  },
];

/**
 * Looks up a verified model entry for the exact selected `provider` and `modelId`.
 * Trims surrounding whitespace and performs case-insensitive exact ID matching
 * (all canonical API model IDs are lowercase). Never selects a different provider
 * or performs fuzzy/partial matching.
 */
export function findModelByProviderAndId(
  provider: LLMProvider,
  modelId: string
): ModelCatalogEntry | undefined {
  const normalizedId = modelId.trim().toLowerCase();
  if (normalizedId.length === 0) {
    return undefined;
  }

  return MODEL_CATALOG.find(
    (entry) =>
      entry.provider === provider && entry.id.toLowerCase() === normalizedId
  );
}
