import { z } from "zod";
import type {
  LLMProvider,
  QualityRequirement,
  TaskType,
  WorkloadLine,
} from "@/types";

const LLM_PROVIDERS = [
  "openai",
  "anthropic",
  "google_gemini",
  "mistral",
  "deepseek",
  "hosted_open_weight",
] as const satisfies readonly [LLMProvider, ...LLMProvider[]];

const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarization",
  "code_generation",
  "rag_qa",
  "agentic_multi_step",
] as const satisfies readonly [TaskType, ...TaskType[]];

const QUALITY_REQUIREMENTS = [
  "frontier",
  "good_enough",
  "cheapest_that_works",
] as const satisfies readonly [QualityRequirement, ...QualityRequirement[]];

export const llmProviderSchema = z.enum(LLM_PROVIDERS);
export const taskTypeSchema = z.enum(TASK_TYPES);
export const qualityRequirementSchema = z.enum(QUALITY_REQUIREMENTS);

export const workloadLineSchema = z.object({
  id: z.string().trim().min(1, "Workload ID is required"),
  provider: llmProviderSchema,
  modelId: z.string().trim().min(1, "Model ID is required"),
  requestsPerMonth: z
    .number()
    .int("Requests per month must be an integer")
    .min(0, "Requests per month must be non-negative"),
  inputTokensPerRequest: z
    .number()
    .int("Input tokens per request must be an integer")
    .min(0, "Input tokens per request must be non-negative"),
  outputTokensPerRequest: z
    .number()
    .int("Output tokens per request must be an integer")
    .min(0, "Output tokens per request must be non-negative"),
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  cacheablePrefixShare: z
    .number()
    .min(0, "Cacheable prefix share must be between 0 and 100")
    .max(100, "Cacheable prefix share must be between 0 and 100"),
  batchEligibleShare: z
    .number()
    .min(0, "Batch eligible share must be between 0 and 100")
    .max(100, "Batch eligible share must be between 0 and 100"),
}) satisfies z.ZodType<WorkloadLine>;

export type ValidatedWorkloadLine = z.infer<typeof workloadLineSchema>;
