# TokenWise — Build Log

Daily engineering log for **TokenWise** (AI Cost Intelligence Platform, Meterline take-home assignment).

---

## Day 1 — 2026-12-16

**Hours worked:** 1 hour 55 minutes

**What shipped:**
- Initialized the Next.js 16 (App Router) + React 19 + strict TypeScript + Tailwind CSS v4 project foundation (`a7ad7da`), including ESLint (`eslint-config-next`), Zod, Recharts, Vitest, React Testing Library, `.env.example`, `.gitignore`, `README.md`, and `/api/health`.
- Built the global dark SaaS design system with CSS custom properties (`src/app/globals.css`), root layout metadata (`src/app/layout.tsx`), reusable UI primitives (`TokenWiseWordmark`, `Button`, `Card`, `Badge`), and a responsive landing page (`src/app/page.tsx`) with clearly labeled illustrative analytics cards and a Recharts trajectory chart.
- Verified the live development server at `http://localhost:3000` across desktop (`1440×900`) and mobile (`390×844`) viewports with zero browser console or network errors.
- Defined core workload domain types (`LLMProvider`, `TaskType`, `QualityRequirement`, `WorkloadLine`) in `src/types/index.ts`, runtime Zod validation in `src/lib/schemas/workload.schema.ts`, and the client-side multi-line `WorkloadForm` in `src/components/workload/workload-form.tsx` with field-level validation (`aeb308d`, 5 test files / 18 tests passing).

**What I learned:**
- Keeping numeric form inputs as string drafts in local state before parsing with Zod avoids browser `Number("") === 0` coercion bugs and yields accurate field-level error messages.
- Using `satisfies z.ZodType<WorkloadLine>` keeps TypeScript domain interfaces and runtime Zod schemas strictly synchronized without losing Zod object helper methods.
- Next.js 16 uses ESLint flat config (`eslint .`) rather than `next lint` and auto-generates `AGENTS.md` on `next dev`.

**What got stuck:**
- `npx create-next-app@latest .` rejected the capitalized `TokenWise` workspace folder name due to npm's lowercase package-naming restriction; resolved by creating `package.json` with `"name": "tokenwise"` directly and installing dependencies cleanly.
- The first sandboxed `npm run build` failed when `next/font/google` could not reach `fonts.googleapis.com` without network access; resolved by running the initial font-fetching build with network access enabled.

**Tomorrow:**
- Define model catalogue domain types and Zod validation schemas, and research official API pricing across all target LLM providers before writing any cost calculations.

---

## Day 2 — 2026-12-17

**Hours worked:** 1 hour 8 minutes

**What shipped:**
- Pushed Day 1's verified workload foundation commit (`aeb308d`) to GitHub (`origin/main`).
- Extended `src/types/index.ts` and created `src/lib/schemas/model-catalog.schema.ts` + `model-catalog.schema.test.ts` (`7fb7e7f`, 6 test files / 41 tests passing) covering:
  - `ModelTier`, `TokenRateCard`, `CacheWritePrice` (multi-duration TTLs), `LongContextPricing` (threshold-based tiers), `TimeDependentPricingSchedule` (UTC half-open `[start, end)` peak periods with non-overlapping validation and metadata-only `HolidayExclusionPolicy`), `ModelPricing`, and `ModelCatalogEntry`.
  - Distinct Batch fields (`batchInputPricePerMillion`, `batchOutputPricePerMillion`, `batchCachedInputPricePerMillion`, `batchCacheWritePrices`, `batchStacksWithCaching`), separate hourly cache storage (`cacheStoragePricePerMillionPerHour`), and strict calendar `effectiveDate` / `validUntil` date validation.
- Researched, audited, and documented official API pricing across all six providers in root `PRICING_SOURCES.md` (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and hosted open-weight models via Groq), explicitly separating verified rates, scheduled future changes, long-context thresholds, non-stacking rules, and unverified/excluded entries.

**What I learned:**
- Real-world LLM pricing cannot be modeled accurately with a single flat input/output rate or a universal batch discount percentage: providers differ materially on multi-TTL cache writes (OpenAI 30m/12h vs. Anthropic 5m/1h), hourly cache storage (Gemini 3.8 Flash), prompt-length thresholds (OpenAI >272K, Anthropic Haiku 5.5 >100K), batch/caching stacking (Anthropic stacks best-effort; Groq explicitly forbids stacking), and UTC peak/off-peak schedules with holiday exclusions (DeepSeek).
- Representing holiday exclusions as metadata (`calendar: "cn_public_holidays"`, `excludePeakOnHolidays`) prevents hardcoding guessed holiday calendars into schemas.

**What got stuck:**
- Multiple pricing documentation discrepancies surfaced during audit and required targeted verification passes: Mistral listing both `ministral-3-3b-25-12` and `ministral-3b-2512`, DeepSeek's pricing page referencing `DeepSeek-V4.1-Flash-1017` vs. getting-started docs referencing `DeepSeek-V4.1-Flash-1214`, OpenAI GPT-6.3 Astra long-context output needing correction from `$60` to `$80`, and excluding Groq preview model `qwen/qwen3.8-27b` from production recommendations.
- Encountered a Windows sandbox `.git/index.lock: Permission denied` error when creating the Day 2 local commit; resolved by running the commit command outside the sandbox.

**Tomorrow:**
- Build the deterministic cost engine incrementally as small, pure, unit-tested calculators (standard, monthly workload, caching, batch, long-context, time-dependent) and plan their unified monthly integration.

---

## Day 3 — 2026-12-18

**Hours worked:** 4 hours

**What shipped:**
- Implemented six standalone, pure, React-independent cost-engine calculators under `src/lib/cost-engine/` with comprehensive unit tests:
  - `standard-cost.ts` (`calculateStandardTokenCost`)
  - `workload-cost.ts` (`calculateWorkloadCost`)
  - `caching-cost.ts` (`calculateCachingCost`)
  - `batch-cost.ts` (`calculateBatchCost`)
  - `long-context-cost.ts` (`calculateLongContextCost`)
  - `time-dependent-cost.ts` (`calculateTimeDependentCost`)
- Designed and implemented the unified monthly workload cost calculator (`monthly-workload-cost.ts`) integrating:
  - Monthly token volume scaling with safe-integer overflow guards.
  - Disjoint `(sync vs. batch) × (cached vs. uncached)` input buckets and `(sync vs. batch)` output buckets so every token is charged exactly once and discounts never double-count.
  - Provider-specific `batchStacksWithCaching` handling (`true` with explicit `batchCachedInputPricePerMillion`, `false`, and `undefined` warning fallback).
  - Per-request long-context threshold selection (`inputTokensPerRequest > thresholdInputTokens`) with strict isolation preventing short-context rate leakage.
  - Optional UTC time-dependent peak/off-peak request allocation (`peakTrafficShare`) with explicit holiday-adjustment assertion (`peakTrafficShareAdjustedForHolidays`) and safe standard-rate fallback when holiday impact is unknown.
- Completed Day 3 verification (13 test files, **219/219 tests passing**, 0 ESLint errors, 0 TypeScript errors, clean Next.js production build), created the Day 3 commit (`d7b36e7`), and pushed both Day 2 (`7fb7e7f`) and Day 3 (`d7b36e7`) commits to GitHub `origin/main`.

**What I learned:**
- Partitioning tokens into mutually exclusive integer buckets via deterministic floor allocation (`allocated = Math.floor((total * share) / 100)`, `remainder = total - allocated`) guarantees exact token conservation and makes double-discounting structurally impossible.
- Checking `a > Math.floor(Number.MAX_SAFE_INTEGER / b)` *before* multiplying prevents silent IEEE-754 precision loss near `2^53 - 1`.
- Month-level aggregate calculations must never use a single synthetic UTC date to test a `holidayDates` list—doing so either flips an entire month's peak traffic to off-peak on one matching date or silently ignores holidays in every other month.

**What got stuck:**
- A focused code review of Stage 1 caught three subtle issues: irrelevant `cached_input_price_missing` / `batch_*_price_missing` warnings firing on empty token buckets (e.g., 100% batch with 0 sync tokens), a missing intermediate safe-integer guard in standalone `caching-cost.ts`, and `Number.isInteger` vs. `Number.isSafeInteger` inconsistency in `standard-cost.ts`—all fixed and covered with regression tests.
- A read-only audit of Task 7D caught the synthetic-date monthly holiday classification flaw (`REFERENCE_DATE_BY_DAY` probing `"2026-01-05"`); fixed by removing synthetic monthly holiday probing and replacing `holidayDates` on the monthly options with the explicit `peakTrafficShareAdjustedForHolidays?: boolean` caller assertion.

**Tomorrow:**
- Populate the verified production model catalogue data from `PRICING_SOURCES.md` (keeping unverified fields omitted), build model comparison/optimization scoring on top of `calculateMonthlyWorkloadCost`, and begin wiring the validated workload form to live cost analysis in the UI.

---

## Day 4 — 2026-12-19

**Hours worked:** 5 hours

**Shipped today:**
- Established persistent light/dark theme support and refined shared UI primitives.
- Built the responsive dashboard navigation shell and Overview, Workloads, Model Catalogue, and Optimization pages.
- Integrated the 15-model catalogue and workload cost analysis into the dashboard.
- Implemented validated workload session persistence across dashboard navigation and reloads.
- Built model downgrade, routing, committed-capacity, and sequential portfolio optimization engines.
- Added task-specific quality evidence metadata and integrated evidence-based downgrade eligibility.
- Expanded automated coverage to 322 passing tests.

**Learned:** Task-specific quality evidence is more defensible than relying on broad commercial model tiers. Optimization levers must be composed sequentially to avoid double-counting savings.

**Stuck on:** Final optimization regression QA remains pending, including browser verification after the quality-evidence integration.

**Tomorrow:** Complete regression QA, fix any approved defects, then prioritize the remaining mandatory MVP features and submission deliverables.
