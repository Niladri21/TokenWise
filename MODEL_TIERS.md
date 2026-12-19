# Model Quality Tiers & Task Evidence

**Last checked:** 2026-12-19  
**Scope:** All 15 active production models in `src/lib/model-catalog/catalog.ts` across all 6 TokenWise `TaskType` categories (`90` model × task pairs).

This document defines task-specific quality tiers (`frontier`, `good_enough`, `cheapest_that_works`) separately from each provider's commercial pricing tier (`flagship`, `mid_tier`, `budget`). Every verified placement cites a publicly accessible HTTPS source and classifies the evidence as either **`independent_benchmark`** or **`provider_documented`**. Any model/task combination without verifiable task-relevant evidence is marked **`unverified`** and must be excluded from automatic quality-based recommendations.

---

## 1. Evidence Classification & Tier-Assignment Rules

### Evidence Classes
- **`independent_benchmark`**: The specific model result is published by an independent evaluator or benchmark organization with a traceable evaluation methodology (e.g., Artificial Analysis Intelligence Index, Coding Agent Index, AutomationBench-AA, AA-Omniscience).
  - Primary independent references checked `2026-12-19`:
    - Artificial Analysis Leaderboards: https://artificialanalysis.ai/leaderboards
    - Artificial Analysis Evaluation Methodology: https://artificialanalysis.ai/evaluations
- **`provider_documented`**: The specific result or capability claim is published by the model provider or hosting vendor, even if it cites a public benchmark name. Useful for bounded eligibility, but weaker than independent comparative evaluation.
- **`unverified`**: No traceable source establishes the claimed model/task quality placement. Excluded from automatic quality-based recommendations.

### Tier-Assignment Rules
1. **`frontier`**: Requires strong, task-relevant comparative evidence from an `independent_benchmark` showing top-band performance against competing models. **Provider-reported claims alone cannot establish `frontier` status.**
2. **`good_enough`**: Requires traceable evidence of relevant task capability (`independent_benchmark` or `provider_documented`), with limitations and comparison caveats explicitly documented.
3. **`cheapest_that_works`**: Requires verified task capability and a defensible cost advantage; it must **never** be inferred from a commercial `budget` tier label alone.
4. **No universal composite cutoff:** A general Intelligence Index score is not a substitute for task-specific evidence on narrow tasks (e.g., coding, RAG, summarization, extraction, or general agentic workflows).
5. **`supportedTasks` is not quality evidence:** The `supportedTasks` array in `catalog.ts` indicates coarse API compatibility only, never quality equivalence.

---

## 2. Task-Specific Quality-Tier Definitions

### 2.1 `chat` (General Conversation & Knowledge Work)
- **`frontier`**: Highest-capability general reasoning, synthesis, and multi-turn instruction adherence for high-stakes user-facing or analytical chat.
- **`good_enough`**: Strong everyday conversational fluency, reasoning, and knowledge accuracy with significantly lower latency or cost than frontier models.
- **`cheapest_that_works`**: Fast, low-cost conversational handling suitable for straightforward Q&A, customer-support triage, and real-time voice/text pipelines where deep reasoning is unnecessary.
- **Evaluation dimensions & tradeoffs:** Broad reasoning accuracy, instruction following, latency/TTFT, and verbosity. General intelligence composites (e.g., Artificial Analysis Intelligence Index, GDPval-AA) are indicative for broad chat/knowledge work but do not measure domain-specific tone or safety alignment.

### 2.2 `classification_extraction` (Structured Output, Triage & Entity Extraction)
- **`frontier`**: Complex, ambiguous multi-label taxonomy classification or nuanced legal/medical extraction where errors carry high downstream cost.
- **`good_enough`**: Reliable schema-constrained JSON extraction and multi-class routing across moderately noisy inputs.
- **`cheapest_that_works`**: High-volume, low-latency intent routing, sentiment/category tagging, and deterministic field extraction.
- **Evaluation dimensions & tradeoffs:** Structured-output adherence, precision/recall on edge cases, and throughput. General reasoning benchmarks do not directly prove JSON schema reliability or domain recall.

### 2.3 `summarization` (Compression & Multi-Document Synthesis)
- **`frontier`**: High-stakes synthesis across long or multimodal documents requiring minimal omission and strict factual grounding.
- **`good_enough`**: Accurate executive summaries and meeting/ticket condensation with acceptable conciseness.
- **`cheapest_that_works`**: Brief, low-cost TL;DR generation and snippet condensation where minor stylistic variance is acceptable.
- **Evaluation dimensions & tradeoffs:** Faithfulness (hallucination rate), coverage of key facts, and output conciseness. General intelligence or long-context comprehension scores do not establish low hallucination rates in summarization.

### 2.4 `code_generation` (Software Engineering, Bug Fixing & Code Review)
- **`frontier`**: Multi-file repository engineering, complex debugging, architecture refactoring, and terminal-driven development.
- **`good_enough`**: Routine feature implementation, unit-test authoring, code review, and single-module edits.
- **`cheapest_that_works`**: Bounded helper scripts, boilerplate generation, and simple localized bug fixes.
- **Evaluation dimensions & tradeoffs:** End-to-end pass rate on repository/terminal benchmarks (Coding Agent Index, Terminal-Bench 4.0, SWE-Bench Verified, DeepSWE, LiveCodeBench), tool-harness sensitivity, and reasoning-effort cost overhead.

### 2.5 `rag_qa` (Retrieval-Augmented Generation & Grounded Q&A)
- **`frontier`**: High-accuracy synthesis over large retrieved corpora with strict citation faithfulness and resistance to distractor passages.
- **`good_enough`**: Dependable grounded Q&A over moderate retrieved context chunks for internal knowledge bases and documentation search.
- **`cheapest_that_works`**: Low-cost fact lookup over short, clean retrieved passages.
- **Evaluation dimensions & tradeoffs:** Long-context retrieval recall and grounding (e.g., AA-LCR, AA-Omniscience), refusal when context lacks an answer, and needle-in-a-haystack stability. **A large context window alone does not prove RAG quality.**

### 2.6 `agentic_multi_step` (Tool Use, Planning & Long-Horizon Execution)
- **`frontier`**: Autonomous multi-step planning, error recovery, and sustained tool execution across complex non-trivial environments.
- **`good_enough`**: Structured multi-step workflows and bounded tool chains with predictable retry paths.
- **`cheapest_that_works`**: Lightweight subagent steps, parallel tool dispatch, and narrow single-hop tool calls.
- **Evaluation dimensions & tradeoffs:** Multi-turn tool accuracy, recovery from tool errors, and end-to-end completion rate on general agent benchmarks (e.g., AutomationBench-AA, OSWorld V2.1). **Coding-only agent benchmarks do not establish general non-coding agentic reliability.**

---

## 3. Verified Model × Task Placements (Checked 2026-12-19)

Commercial catalogue tiers (`flagship`, `mid_tier`, `budget`) are shown for reference only and **never** determine task quality tier on their own. For example, `gemini-4-neon` is commercial `mid_tier` in the catalogue yet earns **`frontier`** placement on `code_generation` and `chat` based on independently verified Artificial Analysis leaderboard results.

### 3.1 `code_generation` (11 Verified · 4 Unverified)

| Provider | Model ID (Version) | Commercial Tier | Task Quality Tier | Evidence Class | Rationale & Metric | Source URL | Limitations |
|---|---|---|---|---|---|---|---|
| `google_gemini` | `gemini-4-neon` | `mid_tier` | **`frontier`** | `independent_benchmark` | Artificial Analysis Coding Agent Index **59** (top comparative band among audited models). | https://artificialanalysis.ai/leaderboards | Requires high/xhigh effort for peak score; caching pricing changes 2027-01-12. |
| `openai` | `gpt-6.3-astra` | `flagship` | **`frontier`** | `independent_benchmark` | Artificial Analysis Coding Agent Index **~55** (with Codex). | https://artificialanalysis.ai/leaderboards | Harness- and reasoning-effort-dependent; high token cost at max effort. |
| `google_gemini` | `gemini-4-carbon` | `flagship` | **`frontier`** | `independent_benchmark` | Artificial Analysis Coding Agent Index **55** (Antigravity CLI). | https://artificialanalysis.ai/leaderboards | Slower and higher cost than Neon on standard coding runs. |
| `anthropic` | `claude-sonnet-5-5` | `mid_tier` | **`good_enough`** | `provider_documented` | Anthropic-reported coding/terminal performance and fast production engineering positioning (capped below `frontier` pending direct independent leaderboard verification). | https://platform.claude.com/docs/en/models/sonnet-5-5/overview | Provider-reported claim; 70.6% Terminal-Bench 4.0 figure was not directly verified on an independent leaderboard row. |
| `anthropic` | `claude-opus-5-5` | `flagship` | **`good_enough`** | `provider_documented` | Anthropic-reported complex reasoning and long-running coding capability (capped below `frontier` pending direct independent coding leaderboard verification). | https://platform.claude.com/docs/en/models/opus-5-5/overview | Provider-reported claim; 66.4% Terminal-Bench 4.0 figure was not directly verified on an independent leaderboard row. |
| `openai` | `gpt-6.2-sol` | `mid_tier` | **`good_enough`** | `provider_documented` | OpenAI documentation positions Sol for routine coding support and general engineering workflows. | https://developers.openai.com/api/docs/models | Provider-documented coding suitability; independent Coding Agent Index row not verified here. |
| `mistral` | `mistral-large-4-0` (`Mistral-Large-4-1T-A52B`) | `flagship` | **`good_enough`** | `provider_documented` | Mistral-reported DeepSWE v1.1 61.7%, SWE-Atlas-QnA 59.4%, Terminal-Bench 4 28.3% (Coding Agent Index 49.8%). | https://docs.mistral.ai/models/mistral-large-4-0 | Provider-reported figures; Terminal-Bench 4 score trails frontier leaders. |
| `hosted_open_weight` | `openai/gpt-oss-120b` | `mid_tier` | **`good_enough`** | `provider_documented` | OpenAI/Groq-reported SWE-Bench Verified ~62.4% (high reasoning effort). | https://console.groq.com/docs/model/openai/gpt-oss-120b | Provider-reported; 131K context window limits very large repo prompts. |
| `anthropic` | `claude-haiku-5-5` | `budget` | **`cheapest_that_works`** | `provider_documented` | Anthropic-documented fast, low-cost execution for bounded script generation and quick fixes. | https://platform.claude.com/docs/en/models/haiku-5-5/overview | Provider-reported; 39.2% Terminal-Bench 4.0 figure was not directly verified on an independent leaderboard row. |
| `deepseek` | `deepseek-flash` (`V4.1-Flash-1214`) | `budget` | **`cheapest_that_works`** | `provider_documented` | DeepSeek-reported `SWE-sweep` code-generation gains at budget pricing. | https://api-docs.deepseek.com/updates/ | Provider-reported coding score; version string discrepancy (`1017` vs `1214`) noted in `PRICING_SOURCES.md`. |
| `mistral` | `mistral-small-2603` (`119B/6.5B MoE`) | `mid_tier` | **`cheapest_that_works`** | `provider_documented` | Mistral-reported LiveCodeBench competitiveness with 120B baselines in thinking mode. | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | Provider-reported; LiveCodeBench tests competitive programming rather than multi-file repo engineering. |

- **Unverified (`code_generation`, 4 models — excluded from automatic recommendations):**
  - `deepseek/deepseek-v4-pro`: Qualitative vendor prose only; no specific verified coding benchmark score confirmed.
  - `openai/gpt-6-luna`: No coding benchmark verified; positioned for lightweight text/voice.
  - `mistral/ministral-3b-2512`: No cloud API coding benchmark verified; 3.4B edge model.
  - `hosted_open_weight/openai/gpt-oss-20b`: No independent or specific coding benchmark score verified.

---

### 3.2 `agentic_multi_step` (2 Verified · 13 Unverified)

| Provider | Model ID (Version) | Commercial Tier | Task Quality Tier | Evidence Class | Rationale & Metric | Source URL | Limitations |
|---|---|---|---|---|---|---|---|
| `google_gemini` | `gemini-4-carbon` | `flagship` | **`frontier`** | `independent_benchmark` | Leads Artificial Analysis `AutomationBench-AA` (independent general automation/agent evaluation). | https://artificialanalysis.ai/leaderboards | High cost and slower latency than Neon; harness configuration still affects production reliability. |
| `deepseek` | `deepseek-flash` (`V4.1-Flash-1214`) | `budget` | **`cheapest_that_works`** | `provider_documented` | DeepSeek-reported `OSWorld V2.1` desktop/OS agent gains with parallel tool calls at budget pricing. | https://api-docs.deepseek.com/updates/ | Provider-reported; time-dependent UTC pricing requires traffic-share input. |

- **Unverified (`agentic_multi_step`, 13 models — excluded from automatic recommendations):**
  - `openai/gpt-6.3-astra`: Cited Coding Agent Index (~55) and Terminal-Bench-Science measure coding/science agents, not general multi-step agentic workflows.
  - `google_gemini/gemini-4-neon`: Cited Coding Agent Index (59) measures coding agents, not general non-coding multi-step agent workflows.
  - `anthropic/claude-opus-5-5`: Secondary-source Terminal-Bench 4.0 (CLI coding) does not establish general multi-step agentic workflows.
  - `anthropic/claude-sonnet-5-5`: Secondary-source Terminal-Bench 4.0 (CLI coding) does not establish general multi-step agentic workflows.
  - `anthropic/claude-haiku-5-5`: Secondary-source Terminal-Bench 4.0 (39.2%) is CLI coding, not general multi-step agent reliability.
  - `openai/gpt-6.2-sol`: General Intelligence Index and vendor prose do not independently establish multi-step agent reliability.
  - `mistral/mistral-large-4-0`: Provider-reported Coding Agent Index and Terminal-Bench 4 are coding-specific, not general agentic workflows.
  - `hosted_open_weight/openai/gpt-oss-120b`: Provider-reported SWE-Bench Verified (62.4%) is a coding benchmark, not general multi-step tool use.
  - `deepseek/deepseek-v4-pro`: Qualitative vendor prose only; no specific verified agent benchmark score confirmed.
  - `openai/gpt-6-luna`, `mistral/mistral-small-2603`, `mistral/ministral-3b-2512`, `hosted_open_weight/openai/gpt-oss-20b`: No agentic benchmark verified.

---

### 3.3 `chat` (9 Verified · 6 Unverified)

| Provider | Model ID (Version) | Commercial Tier | Task Quality Tier | Evidence Class | Rationale & Metric | Source URL | Limitations |
|---|---|---|---|---|---|---|---|
| `openai` | `gpt-6.3-astra` | `flagship` | **`frontier`** | `independent_benchmark` | Artificial Analysis Intelligence Index **61–64** (top comparative band across knowledge & reasoning). | https://artificialanalysis.ai/leaderboards | Over-provisioned for simple conversational turns; max-effort score increases token usage. |
| `google_gemini` | `gemini-4-neon` | `mid_tier` | **`frontier`** | `independent_benchmark` | Artificial Analysis Intelligence Index **61** (xhigh effort). | https://artificialanalysis.ai/leaderboards | Requires high/xhigh effort for top intelligence score. |
| `google_gemini` | `gemini-4-carbon` | `flagship` | **`frontier`** | `independent_benchmark` | Artificial Analysis Intelligence Index **59**. | https://artificialanalysis.ai/leaderboards | Higher cost and slower latency than Neon. |
| `anthropic` | `claude-opus-5-5` | `flagship` | **`frontier`** | `independent_benchmark` | Artificial Analysis Intelligence Index **55–58**; top-band general knowledge work. | https://artificialanalysis.ai/leaderboards | Overlaps with `gpt-6.2-sol` (54–57) in the 55–57 band; verify domain preference directly. |
| `openai` | `gpt-6.2-sol` | `mid_tier` | **`good_enough`** | `independent_benchmark` | Artificial Analysis Intelligence Index **54–57**; balanced everyday assistant at 4× lower price than Astra. | https://artificialanalysis.ai/leaderboards | Upper range (55–57) overlaps Opus 5.5; lower ceiling than Astra on frontier reasoning. |
| `anthropic` | `claude-sonnet-5-5` | `mid_tier` | **`good_enough`** | `provider_documented` | Anthropic-reported GDPval-AA within ~2 points of Opus 5.5 at 30%+ faster generation. | https://platform.claude.com/docs/en/models/sonnet-5-5/overview | Provider-reported comparison; verify tone and fit on domain prompts. |
| `deepseek` | `deepseek-flash` (`V4.1-Flash-1214`) | `budget` | **`cheapest_that_works`** | `independent_benchmark` | Artificial Analysis Intelligence Index **~38** at budget pricing. | https://artificialanalysis.ai/leaderboards | Peak/off-peak UTC pricing schedule applies. |
| `anthropic` | `claude-haiku-5-5` | `budget` | **`cheapest_that_works`** | `independent_benchmark` | Artificial Analysis Intelligence Index **~34**; fast low-cost conversational responses. | https://artificialanalysis.ai/leaderboards | Long-context rate jumps 5× above 100K input tokens. |
| `openai` | `gpt-6-luna` | `budget` | **`cheapest_that_works`** | `independent_benchmark` | Artificial Analysis Intelligence Index **~24**; fastest low-latency chat & voice pipelines. | https://artificialanalysis.ai/leaderboards | Narrow reasoning headroom; keep to straightforward chat turns. |

- **Unverified (`chat`, 6 models — excluded from automatic recommendations):**
  - `hosted_open_weight/openai/gpt-oss-120b`: Provider-reported MMLU (~90.0%) measures static multiple-choice knowledge, not conversational chat quality.
  - `mistral/mistral-large-4-0`, `mistral/mistral-small-2603`, `mistral/ministral-3b-2512`, `deepseek/deepseek-v4-pro`, `hosted_open_weight/openai/gpt-oss-20b`: No independent comparative chat/general intelligence score verified in this audit.

---

### 3.4 `rag_qa` (2 Verified · 13 Unverified)

| Provider | Model ID (Version) | Commercial Tier | Task Quality Tier | Evidence Class | Rationale & Metric | Source URL | Limitations |
|---|---|---|---|---|---|---|---|
| `google_gemini` | `gemini-4-carbon` | `flagship` | **`frontier`** | `independent_benchmark` | Leads Artificial Analysis `AA-Omniscience` with unified 1M-token context window. | https://artificialanalysis.ai/leaderboards | Broad knowledge/grounding proxy; domain-specific citation precision still requires task testing. |
| `mistral` | `mistral-small-2603` | `mid_tier` | **`cheapest_that_works`** | `provider_documented` | Mistral-reported Artificial Analysis LCR **0.72** with concise outputs across 256K context at low token pricing. | https://docs.mistral.ai/models/mistral-small-4-0-26-03 | Provider-reported; lacks verified cached-input pricing in `PRICING_SOURCES.md`. |

- **Unverified (`rag_qa`, 13 models — excluded from automatic recommendations):**
  - `mistral/mistral-large-4-0`: Reported SWE-Atlas-QnA (59.4%) evaluates code-repository Q&A rather than general enterprise RAG grounding.
  - `openai/gpt-6.3-astra`, `openai/gpt-6.2-sol`, `openai/gpt-6-luna`, `anthropic/claude-opus-5-5`, `anthropic/claude-sonnet-5-5`, `anthropic/claude-haiku-5-5`, `google_gemini/gemini-4-neon`, `mistral/ministral-3b-2512`, `deepseek/deepseek-v4-pro`, `deepseek/deepseek-flash`, `hosted_open_weight/openai/gpt-oss-120b`, `hosted_open_weight/openai/gpt-oss-20b`: No dedicated RAG faithfulness or long-context retrieval Q&A benchmark verified (context window size alone is insufficient).

---

### 3.5 `classification_extraction` (4 Verified · 11 Unverified)

| Provider | Model ID (Version) | Commercial Tier | Task Quality Tier | Evidence Class | Rationale & Metric | Source URL | Limitations |
|---|---|---|---|---|---|---|---|
| `openai` | `gpt-6-luna` | `budget` | **`cheapest_that_works`** | `provider_documented` | OpenAI model-selection guidance explicitly targets high-volume classification, extraction, and routing at `$0.10/$0.50` per 1M tokens. | https://developers.openai.com/api/docs/models | Provider-documented positioning; no independent extraction F1 benchmark verified here. |
| `anthropic` | `claude-haiku-5-5` | `budget` | **`cheapest_that_works`** | `provider_documented` | Anthropic overview explicitly targets high-volume classification, data extraction, and fast triage at `$0.10/$0.50` per 1M tokens (≤100K input). | https://platform.claude.com/docs/en/models/haiku-5-5/overview | Provider-documented positioning; long-context pricing shifts 5× above 100K input tokens. |
| `hosted_open_weight` | `openai/gpt-oss-20b` | `budget` | **`cheapest_that_works`** | `provider_documented` | OpenAI/Groq documentation targets lightweight function-calling and rapid structured tasks at `$0.17/$0.36` per 1M tokens. | https://console.groq.com/docs/model/openai/gpt-oss-20b | Provider-documented only; no independent extraction accuracy score verified here. |
| `mistral` | `ministral-3b-2512` | `budget` | **`cheapest_that_works`** | `provider_documented` | Mistral documentation targets low-latency tool calling and compact multilingual tasks (3.4B) at `$0.10/$0.10` per 1M tokens. | https://docs.mistral.ai/models/ministral-3-3b-25-12 | Small 3.4B parameter budget; unsuitable for complex ambiguous schemas. |

- **Unverified (`classification_extraction`, 11 models — excluded from automatic recommendations):**
  - `openai/gpt-6.3-astra`, `openai/gpt-6.2-sol`, `anthropic/claude-opus-5-5`, `anthropic/claude-sonnet-5-5`, `google_gemini/gemini-4-carbon`, `google_gemini/gemini-4-neon`, `mistral/mistral-large-4-0`, `mistral/mistral-small-2603`, `deepseek/deepseek-v4-pro`, `deepseek/deepseek-flash`, `hosted_open_weight/openai/gpt-oss-120b`: No dedicated classification/extraction benchmark verified in this audit.

---

### 3.6 `summarization` (0 Verified · 15 Unverified)

No model currently has a verified summarization faithfulness or hallucination-rate benchmark in this audit. All 15 active catalogue models remain **`unverified`** for `summarization` and are excluded from automatic quality-based recommendations until task-specific summarization evidence is verified:

- `openai/gpt-6.3-astra`: Excluded — backed only by generic vendor prose (*"high-stakes synthesis"*), with no summarization faithfulness or hallucination benchmark.
- `mistral/mistral-small-2603`: Excluded — AA-LCR (0.72) measures long-context comprehension/reasoning, not summarization faithfulness or hallucination rate.
- `openai/gpt-6.2-sol`, `openai/gpt-6-luna`, `anthropic/claude-opus-5-5`, `anthropic/claude-sonnet-5-5`, `anthropic/claude-haiku-5-5`, `google_gemini/gemini-4-carbon`, `google_gemini/gemini-4-neon`, `mistral/mistral-large-4-0`, `mistral/ministral-3b-2512`, `deepseek/deepseek-v4-pro`, `deepseek/deepseek-flash`, `hosted_open_weight/openai/gpt-oss-120b`, `hosted_open_weight/openai/gpt-oss-20b`: Excluded — no summarization benchmark verified.

---

## 4. Coverage Summary (Reconciled to 90 Model × Task Pairs)

| Task Type | `independent_benchmark` | `provider_documented` | Total Verified | `unverified` (Excluded) | Row Total |
|---|---:|---:|---:|---:|---:|
| `code_generation` | 3 | 8 | **11** | **4** | 15 |
| `agentic_multi_step` | 1 | 1 | **2** | **13** | 15 |
| `chat` | 8 | 1 | **9** | **6** | 15 |
| `rag_qa` | 1 | 1 | **2** | **13** | 15 |
| `classification_extraction` | 0 | 4 | **4** | **11** | 15 |
| `summarization` | 0 | 0 | **0** | **15** | 15 |
| **Total** | **13** | **15** | **28** | **62** | **90** |

---

## 5. Judgment, Tradeoffs & Policy Limitations

1. **Benchmarks are not interchangeable across tasks:** A strong score on Coding Agent Index, Terminal-Bench 4.0, or SWE-Bench Verified does not prove low hallucination in `summarization`, strict JSON adherence in `classification_extraction`, or general non-coding `agentic_multi_step` reliability.
2. **Provider-reported claims are weaker than independent benchmarks:** Vendor model cards often evaluate under favorable harnesses, reasoning-effort settings, or curated subsets. TokenWise caps `provider_documented`-only placements below `frontier` and surfaces evidence class transparently.
3. **`supportedTasks` does not establish quality equivalence:** The `supportedTasks` array in `catalog.ts` indicates only coarse API compatibility, never that two models produce equivalent quality on that task.
4. **Handling missing, outdated, or contradictory evidence:**
   - All 62 `unverified` model × task pairs are excluded from automatic quality-based recommendations rather than filled with guesses.
   - Where version strings conflict across provider docs (e.g., DeepSeek `V4.1-Flash-1017` vs. `V4.1-Flash-1214`), the discrepancy is flagged explicitly.
   - Reasoning-effort settings (`low`, `high`, `xhigh`, `max`) materially change both benchmark scores and output token volume; recommendations must never assume `xhigh` benchmark quality at `low`-effort token counts.
5. **Why automatic recommendations must remain conservative:** Downgrading a production LLM carries silent quality regression risk that cannot be detected from pricing tables alone. TokenWise treats task-tier eligibility as a **candidate shortlist filter**—never a guarantee of identical output quality—and requires teams to validate on their own evaluation sets before switching production traffic.
