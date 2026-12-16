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
