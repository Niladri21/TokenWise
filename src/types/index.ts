/** Supported LLM API provider identifiers. */
export type LLMProvider =
  | "openai"
  | "anthropic"
  | "google_gemini"
  | "mistral"
  | "deepseek"
  | "hosted_open_weight";

/** Workload task categories used to evaluate model fit and optimization levers. */
export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarization"
  | "code_generation"
  | "rag_qa"
  | "agentic_multi_step";

/** Target output quality tier required for a workload. */
export type QualityRequirement =
  | "frontier"
  | "good_enough"
  | "cheapest_that_works";

/** Represents a single monthly LLM workload line item for cost analysis. */
export interface WorkloadLine {
  id: string;
  provider: LLMProvider;
  /** Provider-specific model identifier (e.g., canonical API model name). */
  modelId: string;
  requestsPerMonth: number;
  inputTokensPerRequest: number;
  outputTokensPerRequest: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Percentage of input tokens eligible for prompt prefix caching (0 to 100). */
  cacheablePrefixShare: number;
  /** Percentage of requests eligible for asynchronous batch processing (0 to 100). */
  batchEligibleShare: number;
}

/** Commercial capability tier for a catalogued LLM model. */
export type ModelTier = "flagship" | "mid_tier" | "budget";

/** Reusable token rate structure in USD per 1,000,000 tokens. */
export interface TokenRateCard {
  /** Standard input token rate in USD per 1,000,000 tokens. */
  inputPricePerMillion: number;
  /** Standard output token rate in USD per 1,000,000 tokens. */
  outputPricePerMillion: number;
  /** Optional cached input read rate in USD per 1,000,000 tokens. */
  cachedInputPricePerMillion?: number;
}

/** Supported timezones for time-dependent pricing schedules. */
export type PricingTimezone = "UTC";

/** Days of the week for recurring pricing windows. */
export type DayOfWeek =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

/** Supported holiday calendar identifiers for peak-period exclusion policies. */
export type HolidayCalendarId = "none" | "cn_public_holidays";

/** Explicit holiday exclusion policy metadata (no hardcoded holiday dates). */
export interface HolidayExclusionPolicy {
  /** Holiday calendar governing peak-period exclusions. */
  calendar: HolidayCalendarId;
  /** Whether matching public holidays fall back to off-peak rates. */
  excludePeakOnHolidays: boolean;
  /** Optional human-readable policy reference note. */
  notes?: string;
}

/** Recurring weekly peak pricing window in 24-hour HH:mm format. */
export interface PeakPricingPeriod {
  daysOfWeek: DayOfWeek[];
  /** Inclusive window start time in HH:mm format (00:00 to 23:59). */
  startTime: string;
  /** Exclusive window end time in HH:mm format (00:01 to 24:00). */
  endTime: string;
}

/** Schedule defining peak and off-peak token rates for time-dependent pricing. */
export interface TimeDependentPricingSchedule {
  timezone: PricingTimezone;
  peakPeriods: PeakPricingPeriod[];
  peakRates: TokenRateCard;
  offPeakRates: TokenRateCard;
  holidayExclusionPolicy: HolidayExclusionPolicy;
}

/** Cache write pricing tier for a specific prompt cache TTL duration. */
export interface CacheWritePrice {
  /** Cache retention duration in minutes (positive integer). */
  durationMinutes: number;
  /** Cache write rate in USD per 1,000,000 tokens. */
  pricePerMillion: number;
}

/**
 * Long-context pricing tier that applies when request input tokens exceed
 * `thresholdInputTokens`, subject to provider-specific rules (such as billing
 * the entire request at the higher rate).
 */
export interface LongContextPricing {
  /** Input token count above which long-context rates apply (positive integer). */
  thresholdInputTokens: number;
  /** Standard and optional cached-input token rates for long-context requests. */
  rates: TokenRateCard;
  /** Optional long-context cache write pricing tiers keyed by retention duration. */
  cacheWritePrices?: CacheWritePrice[];
  /** Optional long-context asynchronous batch input rate in USD per 1,000,000 tokens. */
  batchInputPricePerMillion?: number;
  /** Optional long-context asynchronous batch output rate in USD per 1,000,000 tokens. */
  batchOutputPricePerMillion?: number;
}

/**
 * Provider pricing metadata for a model, denominated in USD per million tokens.
 * Top-level token rates serve as the default/fallback pricing.
 * Caching, batch, long-context, storage, and time-dependent schedule fields are
 * optional because support varies by provider and model.
 */
export interface ModelPricing extends TokenRateCard {
  /** Optional cache write pricing tiers keyed by retention duration. */
  cacheWritePrices?: CacheWritePrice[];
  /**
   * Optional explicit context-cache storage rate in USD per 1,000,000 tokens per hour.
   * Kept separate from token-based input pricing.
   */
  cacheStoragePricePerMillionPerHour?: number;
  /** Optional asynchronous batch input token rate in USD per 1,000,000 tokens. */
  batchInputPricePerMillion?: number;
  /** Optional asynchronous batch output token rate in USD per 1,000,000 tokens. */
  batchOutputPricePerMillion?: number;
  /**
   * Optional batch cached-input read rate in USD per 1,000,000 tokens.
   * Kept distinct from standard `cachedInputPricePerMillion`.
   */
  batchCachedInputPricePerMillion?: number;
  /**
   * Optional batch cache-write pricing tiers keyed by retention duration.
   * Kept distinct from standard `cacheWritePrices`.
   */
  batchCacheWritePrices?: CacheWritePrice[];
  /**
   * Explicitly records whether provider Batch and prompt-caching modifiers stack.
   * Omit when unverified; do not infer stacking behavior.
   */
  batchStacksWithCaching?: boolean;
  /**
   * Optional long-context pricing tier applying when input tokens exceed
   * `thresholdInputTokens`, subject to provider-specific rules.
   */
  longContextPricing?: LongContextPricing;
  /** Optional time-dependent peak/off-peak pricing schedule. */
  timeDependentSchedule?: TimeDependentPricingSchedule;
  /** Pricing currency code (USD). */
  currency: "USD";
  /** ISO-8601 date (YYYY-MM-DD) when this pricing record became effective. */
  effectiveDate: string;
  /** Optional ISO-8601 date (YYYY-MM-DD) after which this pricing record expires; must be later than `effectiveDate`. */
  validUntil?: string;
  /** Official provider documentation URL verifying this pricing. */
  sourceUrl: string;
}

/** Catalog metadata and pricing reference for a single LLM model. */
export interface ModelCatalogEntry {
  id: string;
  provider: LLMProvider;
  displayName: string;
  tier: ModelTier;
  supportedTasks: TaskType[];
  /** Maximum supported context window in tokens. */
  contextWindow: number;
  pricing: ModelPricing;
  isActive: boolean;
}

export interface IllustrativeMetricCard {
  id: string;
  label: string;
  value: string;
  delta: string;
  caption: string;
  accent: "violet" | "blue" | "emerald";
}

export interface IllustrativeSpendPoint {
  month: string;
  baseline: number;
  optimized: number;
}

export interface IllustrativeWorkloadRow {
  id: string;
  workload: string;
  share: string;
  status: string;
}
