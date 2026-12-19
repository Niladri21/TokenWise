import { z } from "zod";
import {
  llmProviderSchema,
  qualityRequirementSchema,
  taskTypeSchema,
} from "@/lib/schemas/workload.schema";
import type { LLMProvider, QualityRequirement, TaskType } from "@/types";

export type TaskQualityEvidenceType =
  | "independent_benchmark"
  | "provider_documented";

/**
 * Verified task-specific quality placement transcribed strictly from `MODEL_TIERS.md`.
 * Discriminated union enforces at the type level that `provider_documented` placements
 * can never specify `qualityTier: "frontier"`.
 */
export type TaskQualityPlacement =
  | {
      provider: LLMProvider;
      modelId: string;
      modelVersion?: string;
      taskType: TaskType;
      qualityTier: QualityRequirement;
      evidenceType: "independent_benchmark";
      evidenceName: string;
      sourceUrl: string;
      checkedDate: string;
      rationale: string;
      limitations: string;
    }
  | {
      provider: LLMProvider;
      modelId: string;
      modelVersion?: string;
      taskType: TaskType;
      qualityTier: Exclude<QualityRequirement, "frontier">;
      evidenceType: "provider_documented";
      evidenceName: string;
      sourceUrl: string;
      checkedDate: string;
      rationale: string;
      limitations: string;
    };

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(value: string): boolean {
  if (!ISO_DATE_PATTERN.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
  );
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const basePlacementSchema = z.object({
  provider: llmProviderSchema,
  modelId: z.string().trim().min(1, "Model ID is required"),
  modelVersion: z.string().trim().min(1).optional(),
  taskType: taskTypeSchema,
  evidenceName: z.string().trim().min(1, "Evidence name is required"),
  sourceUrl: z
    .string()
    .url("Source URL must be a valid URL")
    .refine(isHttpsUrl, "Source URL must use HTTPS"),
  checkedDate: z
    .string()
    .refine(
      isValidCalendarDate,
      "Checked date must be a real calendar date in YYYY-MM-DD format"
    ),
  rationale: z.string().trim().min(1, "Rationale is required"),
  limitations: z.string().trim().min(1, "Limitations are required"),
});

const independentPlacementSchema = basePlacementSchema.extend({
  evidenceType: z.literal("independent_benchmark"),
  qualityTier: qualityRequirementSchema,
});

const providerDocumentedPlacementSchema = basePlacementSchema.extend({
  evidenceType: z.literal("provider_documented"),
  qualityTier: z.enum(["good_enough", "cheapest_that_works"]),
});

export const taskQualityPlacementSchema = z.discriminatedUnion("evidenceType", [
  independentPlacementSchema,
  providerDocumentedPlacementSchema,
]) satisfies z.ZodType<TaskQualityPlacement>;

/**
 * Exact 28 verified task-specific quality placements from `MODEL_TIERS.md`
 * (checked 2026-12-19: 13 `independent_benchmark` + 15 `provider_documented`).
 * The 62 unverified model × task combinations are intentionally omitted.
 */
export const TASK_QUALITY_PLACEMENTS: readonly TaskQualityPlacement[] = [
  // ---------------------------------------------------------------------------
  // code_generation (11 verified: 3 independent_benchmark, 8 provider_documented)
  // ---------------------------------------------------------------------------
  {
    provider: "google_gemini",
    modelId: "gemini-4-neon",
    taskType: "code_generation",
    qualityTier: "frontier",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Coding Agent Index (59)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Artificial Analysis Coding Agent Index 59 (top comparative band among audited models).",
    limitations:
      "Requires high/xhigh effort for peak score; caching pricing changes 2027-01-12.",
  },
  {
    provider: "openai",
    modelId: "gpt-6.3-astra",
    taskType: "code_generation",
    qualityTier: "frontier",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Coding Agent Index (~55)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale: "Artificial Analysis Coding Agent Index ~55 (with Codex).",
    limitations:
      "Harness- and reasoning-effort-dependent; high token cost at max effort.",
  },
  {
    provider: "google_gemini",
    modelId: "gemini-4-carbon",
    taskType: "code_generation",
    qualityTier: "frontier",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Coding Agent Index (55)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Artificial Analysis Coding Agent Index 55 (Antigravity CLI).",
    limitations: "Slower and higher cost than Neon on standard coding runs.",
  },
  {
    provider: "anthropic",
    modelId: "claude-sonnet-5-5",
    taskType: "code_generation",
    qualityTier: "good_enough",
    evidenceType: "provider_documented",
    evidenceName: "Anthropic Claude Sonnet 5.5 Model Overview",
    sourceUrl: "https://platform.claude.com/docs/en/models/sonnet-5-5/overview",
    checkedDate: "2026-12-19",
    rationale:
      "Anthropic-reported coding/terminal performance and fast production engineering positioning (capped below frontier pending direct independent leaderboard verification).",
    limitations:
      "Provider-reported claim; 70.6% Terminal-Bench 4.0 figure was not directly verified on an independent leaderboard row.",
  },
  {
    provider: "anthropic",
    modelId: "claude-opus-5-5",
    taskType: "code_generation",
    qualityTier: "good_enough",
    evidenceType: "provider_documented",
    evidenceName: "Anthropic Claude Opus 5.5 Model Overview",
    sourceUrl: "https://platform.claude.com/docs/en/models/opus-5-5/overview",
    checkedDate: "2026-12-19",
    rationale:
      "Anthropic-reported complex reasoning and long-running coding capability (capped below frontier pending direct independent coding leaderboard verification).",
    limitations:
      "Provider-reported claim; 66.4% Terminal-Bench 4.0 figure was not directly verified on an independent leaderboard row.",
  },
  {
    provider: "openai",
    modelId: "gpt-6.2-sol",
    taskType: "code_generation",
    qualityTier: "good_enough",
    evidenceType: "provider_documented",
    evidenceName: "OpenAI API Models Documentation",
    sourceUrl: "https://developers.openai.com/api/docs/models",
    checkedDate: "2026-12-19",
    rationale:
      "OpenAI documentation positions Sol for routine coding support and general engineering workflows.",
    limitations:
      "Provider-documented coding suitability; independent Coding Agent Index row not verified here.",
  },
  {
    provider: "mistral",
    modelId: "mistral-large-4-0",
    modelVersion: "Mistral-Large-4-1T-A52B",
    taskType: "code_generation",
    qualityTier: "good_enough",
    evidenceType: "provider_documented",
    evidenceName: "Mistral Large 4 Model Card (DeepSWE v1.1 / Terminal-Bench 4)",
    sourceUrl: "https://docs.mistral.ai/models/mistral-large-4-0",
    checkedDate: "2026-12-19",
    rationale:
      "Mistral-reported DeepSWE v1.1 61.7%, SWE-Atlas-QnA 59.4%, Terminal-Bench 4 28.3% (Coding Agent Index 49.8%).",
    limitations:
      "Provider-reported figures; Terminal-Bench 4 score trails frontier leaders.",
  },
  {
    provider: "hosted_open_weight",
    modelId: "openai/gpt-oss-120b",
    taskType: "code_generation",
    qualityTier: "good_enough",
    evidenceType: "provider_documented",
    evidenceName: "Groq / OpenAI GPT-OSS 120B Model Card (SWE-Bench Verified)",
    sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
    checkedDate: "2026-12-19",
    rationale:
      "OpenAI/Groq-reported SWE-Bench Verified ~62.4% (high reasoning effort).",
    limitations:
      "Provider-reported; 131K context window limits very large repo prompts.",
  },
  {
    provider: "anthropic",
    modelId: "claude-haiku-5-5",
    taskType: "code_generation",
    qualityTier: "cheapest_that_works",
    evidenceType: "provider_documented",
    evidenceName: "Anthropic Claude Haiku 5.5 Model Overview",
    sourceUrl: "https://platform.claude.com/docs/en/models/haiku-5-5/overview",
    checkedDate: "2026-12-19",
    rationale:
      "Anthropic-documented fast, low-cost execution for bounded script generation and quick fixes.",
    limitations:
      "Provider-reported; 39.2% Terminal-Bench 4.0 figure was not directly verified on an independent leaderboard row.",
  },
  {
    provider: "deepseek",
    modelId: "deepseek-flash",
    modelVersion: "V4.1-Flash-1214",
    taskType: "code_generation",
    qualityTier: "cheapest_that_works",
    evidenceType: "provider_documented",
    evidenceName: "DeepSeek Updates (SWE-sweep)",
    sourceUrl: "https://api-docs.deepseek.com/updates/",
    checkedDate: "2026-12-19",
    rationale:
      "DeepSeek-reported SWE-sweep code-generation gains at budget pricing.",
    limitations:
      "Provider-reported coding score; version string discrepancy (1017 vs 1214) noted in PRICING_SOURCES.md.",
  },
  {
    provider: "mistral",
    modelId: "mistral-small-2603",
    modelVersion: "119B/6.5B MoE",
    taskType: "code_generation",
    qualityTier: "cheapest_that_works",
    evidenceType: "provider_documented",
    evidenceName: "Mistral Small 4 Model Documentation (LiveCodeBench)",
    sourceUrl: "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
    checkedDate: "2026-12-19",
    rationale:
      "Mistral-reported LiveCodeBench competitiveness with 120B baselines in thinking mode.",
    limitations:
      "Provider-reported; LiveCodeBench tests competitive programming rather than multi-file repo engineering.",
  },

  // ---------------------------------------------------------------------------
  // agentic_multi_step (2 verified: 1 independent_benchmark, 1 provider_documented)
  // ---------------------------------------------------------------------------
  {
    provider: "google_gemini",
    modelId: "gemini-4-carbon",
    taskType: "agentic_multi_step",
    qualityTier: "frontier",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis AutomationBench-AA",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Leads Artificial Analysis AutomationBench-AA (independent general automation/agent evaluation).",
    limitations:
      "High cost and slower latency than Neon; harness configuration still affects production reliability.",
  },
  {
    provider: "deepseek",
    modelId: "deepseek-flash",
    modelVersion: "V4.1-Flash-1214",
    taskType: "agentic_multi_step",
    qualityTier: "cheapest_that_works",
    evidenceType: "provider_documented",
    evidenceName: "DeepSeek Updates (OSWorld V2.1)",
    sourceUrl: "https://api-docs.deepseek.com/updates/",
    checkedDate: "2026-12-19",
    rationale:
      "DeepSeek-reported OSWorld V2.1 desktop/OS agent gains with parallel tool calls at budget pricing.",
    limitations:
      "Provider-reported; time-dependent UTC pricing requires traffic-share input.",
  },

  // ---------------------------------------------------------------------------
  // chat (9 verified: 8 independent_benchmark, 1 provider_documented)
  // ---------------------------------------------------------------------------
  {
    provider: "openai",
    modelId: "gpt-6.3-astra",
    taskType: "chat",
    qualityTier: "frontier",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Intelligence Index (61–64)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Artificial Analysis Intelligence Index 61–64 (top comparative band across knowledge & reasoning).",
    limitations:
      "Over-provisioned for simple conversational turns; max-effort score increases token usage.",
  },
  {
    provider: "google_gemini",
    modelId: "gemini-4-neon",
    taskType: "chat",
    qualityTier: "frontier",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Intelligence Index (61)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale: "Artificial Analysis Intelligence Index 61 (xhigh effort).",
    limitations: "Requires high/xhigh effort for top intelligence score.",
  },
  {
    provider: "google_gemini",
    modelId: "gemini-4-carbon",
    taskType: "chat",
    qualityTier: "frontier",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Intelligence Index (59)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale: "Artificial Analysis Intelligence Index 59.",
    limitations: "Higher cost and slower latency than Neon.",
  },
  {
    provider: "anthropic",
    modelId: "claude-opus-5-5",
    taskType: "chat",
    qualityTier: "frontier",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Intelligence Index (55–58)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Artificial Analysis Intelligence Index 55–58; top-band general knowledge work.",
    limitations:
      "Overlaps with gpt-6.2-sol (54–57) in the 55–57 band; verify domain preference directly.",
  },
  {
    provider: "openai",
    modelId: "gpt-6.2-sol",
    taskType: "chat",
    qualityTier: "good_enough",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Intelligence Index (54–57)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Artificial Analysis Intelligence Index 54–57; balanced everyday assistant at 4× lower price than Astra.",
    limitations:
      "Upper range (55–57) overlaps Opus 5.5; lower ceiling than Astra on frontier reasoning.",
  },
  {
    provider: "anthropic",
    modelId: "claude-sonnet-5-5",
    taskType: "chat",
    qualityTier: "good_enough",
    evidenceType: "provider_documented",
    evidenceName: "Anthropic Claude Sonnet 5.5 Model Overview (GDPval-AA)",
    sourceUrl: "https://platform.claude.com/docs/en/models/sonnet-5-5/overview",
    checkedDate: "2026-12-19",
    rationale:
      "Anthropic-reported GDPval-AA within ~2 points of Opus 5.5 at 30%+ faster generation.",
    limitations:
      "Provider-reported comparison; verify tone and fit on domain prompts.",
  },
  {
    provider: "deepseek",
    modelId: "deepseek-flash",
    modelVersion: "V4.1-Flash-1214",
    taskType: "chat",
    qualityTier: "cheapest_that_works",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Intelligence Index (~38)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Artificial Analysis Intelligence Index ~38 at budget pricing.",
    limitations: "Peak/off-peak UTC pricing schedule applies.",
  },
  {
    provider: "anthropic",
    modelId: "claude-haiku-5-5",
    taskType: "chat",
    qualityTier: "cheapest_that_works",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Intelligence Index (~34)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Artificial Analysis Intelligence Index ~34; fast low-cost conversational responses.",
    limitations: "Long-context rate jumps 5× above 100K input tokens.",
  },
  {
    provider: "openai",
    modelId: "gpt-6-luna",
    taskType: "chat",
    qualityTier: "cheapest_that_works",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis Intelligence Index (~24)",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Artificial Analysis Intelligence Index ~24; fastest low-latency chat & voice pipelines.",
    limitations:
      "Narrow reasoning headroom; keep to straightforward chat turns.",
  },

  // ---------------------------------------------------------------------------
  // rag_qa (2 verified: 1 independent_benchmark, 1 provider_documented)
  // ---------------------------------------------------------------------------
  {
    provider: "google_gemini",
    modelId: "gemini-4-carbon",
    taskType: "rag_qa",
    qualityTier: "frontier",
    evidenceType: "independent_benchmark",
    evidenceName: "Artificial Analysis AA-Omniscience",
    sourceUrl: "https://artificialanalysis.ai/leaderboards",
    checkedDate: "2026-12-19",
    rationale:
      "Leads Artificial Analysis AA-Omniscience with unified 1M-token context window.",
    limitations:
      "Broad knowledge/grounding proxy; domain-specific citation precision still requires task testing.",
  },
  {
    provider: "mistral",
    modelId: "mistral-small-2603",
    modelVersion: "119B/6.5B MoE",
    taskType: "rag_qa",
    qualityTier: "cheapest_that_works",
    evidenceType: "provider_documented",
    evidenceName: "Mistral Small 4 Model Documentation (AA-LCR 0.72)",
    sourceUrl: "https://docs.mistral.ai/models/mistral-small-4-0-26-03",
    checkedDate: "2026-12-19",
    rationale:
      "Mistral-reported Artificial Analysis LCR 0.72 with concise outputs across 256K context at low token pricing.",
    limitations:
      "Provider-reported; lacks verified cached-input pricing in PRICING_SOURCES.md.",
  },

  // ---------------------------------------------------------------------------
  // classification_extraction (4 verified: 0 independent_benchmark, 4 provider_documented)
  // ---------------------------------------------------------------------------
  {
    provider: "openai",
    modelId: "gpt-6-luna",
    taskType: "classification_extraction",
    qualityTier: "cheapest_that_works",
    evidenceType: "provider_documented",
    evidenceName: "OpenAI API Models Documentation",
    sourceUrl: "https://developers.openai.com/api/docs/models",
    checkedDate: "2026-12-19",
    rationale:
      "OpenAI model-selection guidance explicitly targets high-volume classification, extraction, and routing at $0.10/$0.50 per 1M tokens.",
    limitations:
      "Provider-documented positioning; no independent extraction F1 benchmark verified here.",
  },
  {
    provider: "anthropic",
    modelId: "claude-haiku-5-5",
    taskType: "classification_extraction",
    qualityTier: "cheapest_that_works",
    evidenceType: "provider_documented",
    evidenceName: "Anthropic Claude Haiku 5.5 Model Overview",
    sourceUrl: "https://platform.claude.com/docs/en/models/haiku-5-5/overview",
    checkedDate: "2026-12-19",
    rationale:
      "Anthropic overview explicitly targets high-volume classification, data extraction, and fast triage at $0.10/$0.50 per 1M tokens (<=100K input).",
    limitations:
      "Provider-documented positioning; long-context pricing shifts 5× above 100K input tokens.",
  },
  {
    provider: "hosted_open_weight",
    modelId: "openai/gpt-oss-20b",
    taskType: "classification_extraction",
    qualityTier: "cheapest_that_works",
    evidenceType: "provider_documented",
    evidenceName: "Groq / OpenAI GPT-OSS 20B Model Documentation",
    sourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b",
    checkedDate: "2026-12-19",
    rationale:
      "OpenAI/Groq documentation targets lightweight function-calling and rapid structured tasks at $0.17/$0.36 per 1M tokens.",
    limitations:
      "Provider-documented only; no independent extraction accuracy score verified here.",
  },
  {
    provider: "mistral",
    modelId: "ministral-3b-2512",
    modelVersion: "Ministral-3-3B-2512",
    taskType: "classification_extraction",
    qualityTier: "cheapest_that_works",
    evidenceType: "provider_documented",
    evidenceName: "Mistral Ministral 3 3B Model Documentation",
    sourceUrl: "https://docs.mistral.ai/models/ministral-3-3b-25-12",
    checkedDate: "2026-12-19",
    rationale:
      "Mistral documentation targets low-latency tool calling and compact multilingual tasks (3.4B) at $0.10/$0.10 per 1M tokens.",
    limitations:
      "Small 3.4B parameter budget; unsuitable for complex ambiguous schemas.",
  },
  // summarization: 0 verified placements (all 15 models unverified and omitted)
];

const QUALITY_RANK: Readonly<Record<QualityRequirement, number>> = {
  cheapest_that_works: 1,
  good_enough: 2,
  frontier: 3,
};

/**
 * Looks up verified task-specific quality evidence by exact `(provider, modelId, taskType)`.
 * Trims surrounding whitespace and normalizes `modelId` casing consistently with
 * `findModelByProviderAndId`. Returns `undefined` for all unverified combinations
 * and never falls back to commercial catalogue tiers or `supportedTasks`.
 */
export function findTaskQualityPlacement(
  provider: LLMProvider,
  modelId: string,
  taskType: TaskType
): TaskQualityPlacement | undefined {
  const normalizedId = modelId.trim().toLowerCase();
  if (normalizedId.length === 0) {
    return undefined;
  }

  return TASK_QUALITY_PLACEMENTS.find(
    (entry) =>
      entry.provider === provider &&
      entry.taskType === taskType &&
      entry.modelId.toLowerCase() === normalizedId
  );
}

/**
 * Returns true when a verified placement's `placementTier` meets or exceeds
 * `requiredQuality`:
 * - `frontier` requires `frontier`
 * - `good_enough` accepts `frontier` or `good_enough`
 * - `cheapest_that_works` accepts `frontier`, `good_enough`, or `cheapest_that_works`
 */
export function meetsTaskQualityRequirement(
  placementTier: QualityRequirement,
  requiredQuality: QualityRequirement
): boolean {
  return QUALITY_RANK[placementTier] >= QUALITY_RANK[requiredQuality];
}
