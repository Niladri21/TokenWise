# Pricing Sources

**Last checked:** 2026-12-17  
**Audit date:** 2026-12-17  
**Currency:** USD  
**Unit:** Prices are per 1 million tokens unless otherwise specified.

This document records provider-published API prices. Pricing can change, and calculations must use the applicable effective date and provider conditions.

## Google Gemini

**Official pricing:** https://ai.google.dev/gemini-api/docs/pricing  
**Additional official pricing reference:** https://cloud.google.com/model-garden/pricing

### Gemini 4 Carbon

- **API ID:** `gemini-4-carbon`
- **Verification status:** Verified.
- **Standard input:** $4.00
- **Standard output:** $20.00 *(includes thinking/reasoning tokens)*
- **Cached input:** $0.20 *(implicit caching only; explicit caching not supported)*
- **Batch input:** $2.00
- **Batch output:** $10.00
- **Context window:** 1,048,576 tokens (1M unified input and output; default max output 65,536, up to 1,048,576 with long decodes).
- **Official pricing:** https://ai.google.dev/gemini-api/docs/pricing
- **Official model/API documentation:** https://ai.google.dev/gemini-api/docs/models
- **Checked:** 2026-12-17.

Pricing conditions:
- Paid API tier only (not available on the free tier).
- Implicit caching only; explicit context caching is not supported.
- **Scheduled caching pricing change (effective 2027-01-12):** Cache writes on Gemini 4 models will be billed at 1.25× base input ($5.00/1M on Standard) and eligible cache reads at 0.05× base input ($0.20/1M on Standard).
- Keep any applicable cache storage charges separate from cached token rates.

### Gemini 4 Neon

- **API ID:** `gemini-4-neon`
- **Verification status:** Verified.
- **Standard input:** $3.00 *(Standard Global; Non-global $3.30)*
- **Standard output:** $15.00 *(Standard Global; Non-global $16.50; includes thinking/reasoning tokens)*
- **Cached input:** $0.15 *(implicit caching; Standard)*
- **Batch input:** $1.50
- **Batch output:** $7.50
- **Context window:** 1,048,576 tokens (1M unified input and output; default max output 64K, up to 1M with long decodes).
- **Official pricing:** https://ai.google.dev/gemini-api/docs/pricing
- **Official model/API documentation:** https://ai.google.dev/gemini-api/docs/models
- **Checked:** 2026-12-17.

Pricing conditions:
- Paid API tier only (not available on the free tier).
- **Scheduled caching pricing change (effective 2027-01-12):** Cache writes on Gemini 4 models will be billed at 1.25× base input ($3.75/1M on Standard Global) and eligible cache reads at 0.05× base input ($0.15/1M on Standard Global).
- Keep any applicable cache storage charges separate from cached token rates (do not treat cache storage as free).

### Gemini 3.8 Flash

- **API ID:** `gemini-3.8-flash`
- **Verification status:** Verified.
- **Standard input:** $0.75
- **Standard output:** $3.75
- **Cached input:** $0.075
- **Batch input:** $0.375
- **Batch cached input:** $0.0375
- **Batch output:** $1.875
- **Context window:** Not recorded; verify from an official model specification before using.
- **Official pricing:** https://ai.google.dev/gemini-api/docs/pricing
- **Official model/API documentation:** https://ai.google.dev/gemini-api/docs/models
- **Checked:** 2026-12-17.

Pricing conditions:
- Standard and batch rates above apply through 2026-12-31.
- From 2027-01-01, standard input changes to $1.50 and output to $7.50.
- Cached input changes to $0.15.
- Batch input changes to $0.75, batch cached input changes to $0.075 (from $0.0375 through 2026-12-31), and batch output changes to $3.75.
- Explicit context-cache storage is billed separately from cached token rates at $0.50 per million tokens per hour through 2026-12-31, increasing to $1.00 per million tokens per hour from 2027-01-01.
- Cache storage charges must remain separate from cached token rates and must not be treated as free.
- Prices are for the paid API tier; do not mix free-tier pricing with paid-tier calculations.

## Mistral

**Official pricing:** https://docs.mistral.ai/inference/pricing?currency=usd  
**Official model catalogue:** https://docs.mistral.ai/models

### Mistral Large 4

- **API ID:** `mistral-large-4-0`
- **Verification status:** Verified.
- **Standard input:** $0.70
- **Standard output:** $2.10
- **Cached input:** $0.07
- **Batch input/output:** Not recorded; exact batch prices were not verified.
- **Context window:** 1,000,000 tokens.
- **Official pricing:** https://docs.mistral.ai/inference/pricing?currency=usd
- **Official model documentation:** https://docs.mistral.ai/models/mistral-large-4-0
- **Checked:** 2026-12-17.

Pricing conditions:
- The official pricing table lists a separate cached-input price.
- Batch support is listed in the model features, but the exact batch prices must be confirmed before applying a discount.
- Do not assume a 50% batch discount without a verified price or explicit provider rule.

### Mistral Small 4

- **API ID:** `mistral-small-2603`
- **Verification status:** Verified.
- **Standard input:** $0.15
- **Standard output:** $0.60
- **Cached input:** Not listed in the current official pricing table.
- **Batch input/output:** Not recorded; exact batch prices were not verified.
- **Context window:** 256,000 tokens.
- **Official pricing:** https://docs.mistral.ai/inference/pricing?currency=usd
- **Official model documentation:** https://docs.mistral.ai/models/mistral-small-4-0-26-03
- **Checked:** 2026-12-17.

Pricing conditions:
- The official pricing table does not list a cached-input price for this model.
- Batch support is listed in the model features, but exact batch rates remain unverified.
- Do not infer a caching or batch discount.

### Ministral 3 3B

- **Documented API IDs:** Both `ministral-3-3b-25-12` and `ministral-3b-2512` are listed in the official Mistral model documentation.
- **Chosen Canonical API ID:** `ministral-3b-2512`
- **Verification status:** Verified.
- **Standard input:** $0.10
- **Standard output:** $0.10
- **Cached input:** Not listed in the current official pricing table.
- **Batch input/output:** Not recorded; exact batch prices were not verified.
- **Context window:** 256,000 tokens.
- **Official pricing:** https://docs.mistral.ai/inference/pricing?currency=usd
- **Official model documentation:** https://docs.mistral.ai/models/ministral-3-3b-25-12
- **Checked:** 2026-12-17.

Pricing conditions:
- Both `ministral-3-3b-25-12` and `ministral-3b-2512` appear in official Mistral model documentation; TokenWise standardizes on `ministral-3b-2512` as the canonical catalogue ID without treating `ministral-3-3b-25-12` as invalid.
- The official pricing table does not list a cached-input price.
- Batch support is listed in the model documentation, but exact batch rates remain unverified.
- Do not infer discounts.

## DeepSeek

**Official pricing:** https://api-docs.deepseek.com/quick_start/pricing/  
**Official model listing and context metadata:** https://api-docs.deepseek.com/api/list-models/  
**Official changelog:** https://api-docs.deepseek.com/updates/

### DeepSeek V4.1 Flash

- **API ID:** `deepseek-flash`
- **Underlying version discrepancy (unresolved):** Pricing page lists `DeepSeek-V4.1-Flash-1017`, while getting-started documentation lists `DeepSeek-V4.1-Flash-1214`.
- **Verification status:** Verified (using stable API ID `deepseek-flash`).
- **Standard input (off-peak):** $0.15
- **Cached input (off-peak):** $0.003
- **Standard output (off-peak):** $0.60
- **Standard input (peak):** $0.30
- **Cached input (peak):** $0.006
- **Standard output (peak):** $1.20
- **Batch input/output:** Not verified; no official batch pricing was located.
- **Context window:** 1,048,576 tokens.
- **Maximum output:** 384K tokens.
- **Official pricing:** https://api-docs.deepseek.com/quick_start/pricing/
- **Official model metadata:** https://api-docs.deepseek.com/api/list-models/
- **Checked:** 2026-12-17.

### DeepSeek V4 Pro

- **API ID:** `deepseek-v4-pro`
- **Verification status:** Verified.
- **Standard input (off-peak):** $0.66
- **Cached input (off-peak):** $0.022
- **Standard output (off-peak):** $1.98
- **Standard input (peak):** $1.32
- **Cached input (peak):** $0.044
- **Standard output (peak):** $3.96
- **Batch input/output:** Not verified; no official batch pricing was located.
- **Context window:** 1,048,576 tokens.
- **Maximum output:** 384K tokens.
- **Official pricing:** https://api-docs.deepseek.com/quick_start/pricing/
- **Official model metadata:** https://api-docs.deepseek.com/api/list-models/
- **Checked:** 2026-12-17.

Pricing conditions (DeepSeek):
- Peak hours are 01:00–04:00 UTC and 06:00–10:00 UTC, Monday–Friday, excluding Chinese public holidays.
- All other hours are off-peak.
- Prefix caching is automatic.
- Do not apply a batch discount; no official batch pricing was verified.
- **Documentation discrepancy:** DeepSeek's pricing page references `DeepSeek-V4.1-Flash-1017` whereas the getting-started documentation references `DeepSeek-V4.1-Flash-1214` (following the December 14, 2026 Flash update). Keep the stable API ID `deepseek-flash` and do not assume a resolution to the underlying version-string discrepancy.
- DeepSeek currently exposes two supported API models (`deepseek-flash` and `deepseek-v4-pro`). A third model/tier was not verified and must not be invented.

## Groq

**Official model availability:** https://console.groq.com/docs/models  
**Official batch documentation:** https://console.groq.com/docs/batch  
**Official prompt caching documentation:** https://console.groq.com/docs/prompt-caching

### GPT-OSS 120B

- **API ID:** `openai/gpt-oss-120b`
- **Verification status:** Verified.
- **Standard input:** $0.33
- **Cached input:** $0.17
- **Standard output:** $0.71
- **Batch input:** $0.165
- **Batch output:** $0.355
- **Context window:** 131,072 tokens.
- **Maximum output:** 65,536 tokens.
- **Official model documentation:** https://console.groq.com/docs/model/openai/gpt-oss-120b
- **Checked:** 2026-12-17.

### GPT-OSS 20B

- **API ID:** `openai/gpt-oss-20b`
- **Verification status:** Verified.
- **Standard input:** $0.17
- **Cached input:** $0.09
- **Standard output:** $0.36
- **Batch input:** $0.085
- **Batch output:** $0.18
- **Context window:** 131,072 tokens.
- **Maximum output:** 65,536 tokens.
- **Official model documentation:** https://console.groq.com/docs/model/openai/gpt-oss-20b
- **Checked:** 2026-12-17.

### Qwen 3.8 27B (PREVIEW — Excluded from Production Catalogue)

- **API ID:** `qwen/qwen3.8-27b`
- **Verification status:** **EXCLUDED from production catalogue recommendations** (classified by Groq as **Preview**; pricing and model details preserved below for reference only).
- **Standard input:** $0.80
- **Standard output:** $4.00
- **Cached input:** Not listed.
- **Batch input/output:** Not verified; not listed among supported batch models.
- **Context window:** 131,072 tokens.
- **Maximum output:** 16,384 tokens.
- **Official model documentation:** https://console.groq.com/docs/model/qwen/qwen3.8-27b
- **Checked:** 2026-12-17.

Pricing conditions (Groq):
- Prompt caching is automatic, providing a 50% discount on successful cache hits for supported models.
- Batch processing provides a 50% discount for supported models.
- Batch and prompt caching discounts do **not** stack.
- `qwen/qwen3.8-27b` is classified by Groq as **Preview**, is **excluded from production catalogue recommendations**, and is not listed among Groq's supported batch models.
- Do not assign a production budget tier to Qwen 3.8 27B simply because it is cheaper than another model from a different provider.

## OpenAI

**Official pricing:** https://developers.openai.com/api/docs/pricing  
**Official model catalogue:** https://developers.openai.com/api/docs/models  
**Astra model details:** https://developers.openai.com/api/docs/models/gpt-6.3-astra  
**Prompt caching guide:** https://developers.openai.com/api/docs/guides/prompt-caching  
**Batch API guide:** https://developers.openai.com/api/docs/guides/batch

### GPT-6.3 Astra

- **API ID:** `gpt-6.3-astra`
- **Tier:** Flagship *(highest-capability tier for complex reasoning, frontier coding, and high-stakes synthesis per OpenAI model-selection guidance)*
- **Verification status:** Verified.
- **Standard input:** $8.00
- **Standard output:** $40.00
- **Cached input:** $0.40
- **Cache write (30 minutes):** $10.00 *(1.25× standard input)*
- **Cache write (12 hours):** $20.00 *(2.5× standard input)*
- **Batch input:** $4.00
- **Batch cached input:** $0.20
- **Batch output:** $20.00
- **Batch cache write (30 minutes):** $5.00
- **Batch cache write (12 hours):** $10.00
- **Context window:** 1,050,000 tokens.
- **Maximum output:** 128,000 tokens.
- **Official pricing:** https://developers.openai.com/api/docs/pricing
- **Official model details:** https://developers.openai.com/api/docs/models/gpt-6.3-astra
- **Checked:** 2026-12-17.

### GPT-6.2 Sol

- **API ID:** `gpt-6.2-sol`
- **Tier:** Mid-tier *(balanced capability, latency, and cost tier for general production workloads per OpenAI model-selection guidance)*
- **Verification status:** Verified.
- **Standard input:** $2.00
- **Standard output:** $10.00
- **Cached input:** $0.10
- **Cache write (30 minutes):** $2.50 *(1.25× standard input)*
- **Cache write (12 hours):** $5.00 *(2.5× standard input)*
- **Batch input:** $1.00
- **Batch cached input:** $0.05
- **Batch output:** $5.00
- **Batch cache write (30 minutes):** $1.25
- **Batch cache write (12 hours):** $2.50
- **Context window:** 1,050,000 tokens.
- **Maximum output:** 128,000 tokens.
- **Official pricing:** https://developers.openai.com/api/docs/pricing
- **Official model catalogue:** https://developers.openai.com/api/docs/models
- **Checked:** 2026-12-17.

### GPT-6 Luna

- **API ID:** `gpt-6-luna`
- **Tier:** Budget *(high-volume, low-cost tier for classification, extraction, routing, and lightweight tasks per OpenAI model-selection guidance)*
- **Verification status:** Verified.
- **Standard input:** $0.10
- **Standard output:** $0.50
- **Cached input:** $0.01
- **Cache write (30 minutes):** $0.125 *(1.25× standard input)*
- **Cache write (12 hours):** $0.25 *(2.5× standard input)*
- **Batch input:** $0.05
- **Batch cached input:** $0.005
- **Batch output:** $0.25
- **Batch cache write (30 minutes):** $0.0625
- **Batch cache write (12 hours):** $0.125
- **Context window:** 1,050,000 tokens.
- **Maximum output:** 128,000 tokens.
- **Official pricing:** https://developers.openai.com/api/docs/pricing
- **Official model catalogue:** https://developers.openai.com/api/docs/models
- **Checked:** 2026-12-17.

#### Official Batch Cache-Write Rates — Short Context (USD per 1M tokens)

| Model | Batch 30m write | Batch 12h write |
| --- | ---: | ---: |
| `gpt-6.3-astra` | $5.00 | $10.00 |
| `gpt-6.2-sol` | $1.25 | $2.50 |
| `gpt-6-luna` | $0.0625 | $0.125 |

#### Official Long-Context Standard Rates (>272,000 Input Tokens, USD per 1M tokens)

| Model | Input | Cached input | Output | 30m cache write | 12h cache write |
| --- | ---: | ---: | ---: | ---: | ---: |
| `gpt-6.3-astra` | $16.00 | $0.80 | $80.00 | $20.00 | $40.00 |
| `gpt-6.2-sol` | $4.00 | $0.20 | $20.00 | $5.00 | $10.00 |
| `gpt-6-luna` | $0.20 | $0.02 | $1.00 | $0.25 | $0.50 |

Pricing conditions (OpenAI):
- Prompt caching is enabled by default for supported models; cache reads are billed at the published cached-input rate.
- Cache writes are priced separately by lifetime: 30-minute lifetime at 1.25× standard input rate and 12-hour lifetime at 2.5× standard input rate.
- Cache-write pricing is **not** an additive surcharge on top of normal input pricing; each input token is billed under its applicable uncached, cached-read, or cache-write category.
- Batch API provides 50% of the corresponding Standard rates with a completion window of up to 24 hours; do **not** combine or apply discounts a second time.
- Published short-context batch cached-input rates (`$0.20`, `$0.05`, `$0.005`) and short-context batch cache-write rates (table above) are officially published at https://developers.openai.com/api/docs/pricing.
- **Context window vs. long-context pricing threshold:** All three models support a `1,050,000`-token context window, whereas long-context pricing triggers when a request exceeds `272,000` input tokens. Long-context rates in the table above apply to the entire request where specified by the provider.
- **Long-context Batch & cache-write confirmation required:** Long-context Batch rates and long-context Batch cache-write rates require direct official confirmation before being used by the cost calculator.
- Tier placement (`flagship`, `mid_tier`, `budget`) follows OpenAI's model-selection guidance across `gpt-6.3-astra`, `gpt-6.2-sol`, and `gpt-6-luna`.
- Do not include Fast or Ultrafast processing modes in the default cost calculator; these are separate processing modes.

## Anthropic

**Official pricing:** https://platform.claude.com/docs/en/about-claude/pricing  
**Official models overview:** https://platform.claude.com/docs/en/models/overview  
**Opus 5.5 overview:** https://platform.claude.com/docs/en/models/opus-5-5/overview  
**Sonnet 5.5 overview:** https://platform.claude.com/docs/en/models/sonnet-5-5/overview  
**Haiku 5.5 overview:** https://platform.claude.com/docs/en/models/haiku-5-5/overview  
**Prompt caching guide:** https://platform.claude.com/docs/en/build-with-claude/prompt-caching  
**Context windows guide:** https://platform.claude.com/docs/en/build-with-claude/context-windows

### Claude Opus 5.5

- **API ID:** `claude-opus-5-5`
- **Tier:** Flagship
- **Verification status:** Verified.
- **Standard input:** $4.00
- **Standard output:** $20.00 *(adaptive thinking tokens bill as output)*
- **Cache write (5-minute TTL):** $5.00 *(1.25× standard input)*
- **Cache write (1-hour TTL):** $8.00 *(2× standard input)*
- **Cache read:** $0.20 *(0.05× / 5% of standard input)*
- **Batch input:** $2.00 *(50% off standard input)*
- **Batch output:** $10.00 *(50% off standard output)*
- **Context window:** 1,000,000 tokens *(flat pricing across full 1M context window; no long-context surcharge)*.
- **Maximum output:** 128,000 tokens *(beta max output up to 300,000 tokens via Batch API)*.
- **Official pricing:** https://platform.claude.com/docs/en/about-claude/pricing
- **Official model overview:** https://platform.claude.com/docs/en/models/opus-5-5/overview
- **Checked:** 2026-12-17.

### Claude Sonnet 5.5

- **API ID:** `claude-sonnet-5-5`
- **Tier:** Mid-tier
- **Verification status:** Verified.
- **Standard input:** $2.00
- **Standard output:** $10.00
- **Cache write (5-minute TTL):** $2.50 *(1.25× standard input)*
- **Cache write (1-hour TTL):** $4.00 *(2× standard input)*
- **Cache read:** $0.10 *(0.05× / 5% of standard input)*
- **Batch input:** $1.00 *(50% off standard input)*
- **Batch output:** $5.00 *(50% off standard output)*
- **Context window:** 1,000,000 tokens *(flat pricing across full 1M context window; no long-context surcharge)*.
- **Maximum output:** 128,000 tokens *(beta max output up to 300,000 tokens via Batch API)*.
- **Official pricing:** https://platform.claude.com/docs/en/about-claude/pricing
- **Official model overview:** https://platform.claude.com/docs/en/models/sonnet-5-5/overview
- **Checked:** 2026-12-17.

### Claude Haiku 5.5

- **API ID:** `claude-haiku-5-5`
- **Tier:** Budget
- **Verification status:** Verified.
- **Context window:** 1,000,000 tokens *(prompt-length pricing tier shifts above 100,000 input tokens)*.
- **Maximum output:** 128,000 tokens *(beta max output up to 300,000 tokens via Batch API)*.
- **Official pricing:** https://platform.claude.com/docs/en/about-claude/pricing
- **Official model overview:** https://platform.claude.com/docs/en/models/haiku-5-5/overview
- **Checked:** 2026-12-17.

#### Claude Haiku 5.5 Prompt-Length Pricing Tiers (USD per 1M tokens)

| Token Category | Prompts ≤ 100,000 Input Tokens | Prompts > 100,000 Input Tokens |
| --- | ---: | ---: |
| Standard input | $0.10 | $0.50 |
| Standard output | $0.50 | $2.50 |
| Cache write (5-minute TTL, 1.25×) | $0.125 | $0.625 |
| Cache write (1-hour TTL, 2×) | $0.20 | $1.00 |
| Cache read (0.10×) | $0.01 | $0.05 |
| Batch input (50% off Standard) | $0.05 | $0.25 |
| Batch output (50% off Standard) | $0.25 | $1.25 |

Pricing conditions (Anthropic):
- **Prompt caching write multipliers:** 5-minute TTL writes cost 1.25× the applicable base input rate (refreshed on cache hits); 1-hour TTL writes (`ttl: "1h"`) cost 2× the applicable base input rate.
- **Cache read discounts:** Opus 5.5 and Sonnet 5.5 bill cache reads at 5% (0.05×) of base input; Haiku 5.5 bills cache reads at 10% (0.10×) of the applicable base input tier.
- **Prompt-length threshold (Haiku 5.5 only):** For `claude-haiku-5-5`, prompts exceeding 100,000 input tokens trigger the higher long-context rate tier for the entire request (`$0.50` input / `$2.50` output). Opus 5.5 and Sonnet 5.5 have flat pricing across their full 1,000,000-token context window with no long-context surcharge.
- **Message Batches API:** Provides a 50% discount on Standard input and output rates for asynchronous workloads.
- **Batch + Prompt Caching interaction:** Anthropic explicitly documents that Batch and prompt-caching pricing modifiers stack; effective Batch cache-write and cache-read rates can be derived by applying the 50% Batch discount to the applicable published cache rate. Actual Batch cache-hit rates remain **best-effort** and depend on request patterns (e.g., concurrent batch processing and cache priming).
- **Optional Fast Mode (Opus 5.5):** Fast Mode (`$8.00` input / `$40.00` output) is a separate processing mode and must not be included in default cost calculations.

## Verification and calculation policy

1. Only use exact API IDs confirmed by official provider documentation.
2. Use the standard input and output rates as the baseline.
3. Apply caching only where a provider-published cached-input rate exists.
4. Apply batch pricing only where the exact batch rate or an explicit, applicable provider discount has been verified.
5. Model context windows must be backed by official model documentation.
6. Track effective dates and scheduled pricing changes separately.
7. Do not treat cache-storage charges as free.
8. Unverified fields must remain unavailable rather than being filled with estimates.
9. Recheck official pricing before deployment and whenever a provider announces a pricing change.
