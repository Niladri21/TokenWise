import type { WorkloadAnalysisResult } from "@/lib/cost-engine/analyze-workloads";
import type { MonthlyWorkloadWarning } from "@/lib/cost-engine/monthly-workload-cost";

/** Flat committed-capacity discount percentage specified by the Meterline assignment. */
export const METERLINE_COMMITTED_CAPACITY_DISCOUNT_PERCENT = 20 as const;

const MONTHS_PER_YEAR = 12;
const USD_NORMALIZATION_DECIMALS = 10;
/** Upper bound ensuring annualized and decimal-normalized USD math stay finite and accurate. */
const MAX_SAFE_USD_SPEND = 1e12;

export interface CommittedCapacityDirectInput {
  /** Known monthly list-price token spend in USD (must be finite, non-negative, and safe). */
  knownMonthlyListSpend: number;
  /** True when the spend reflects only a subset of submitted workloads. */
  isPartial?: boolean;
  /** Optional count of successfully priced workload lines represented in the spend. */
  calculatedLineCount?: number;
  /** Optional count of unpriced or failed workload lines excluded from the spend. */
  excludedLineCount?: number;
  /** Optional upstream cost-engine warnings to preserve. */
  warnings?: readonly MonthlyWorkloadWarning[];
}

export type CommittedCapacityInput =
  | { analysis: WorkloadAnalysisResult }
  | CommittedCapacityDirectInput;

export interface CommittedCapacityResult {
  isHypotheticalScenario: true;
  scenarioLabel: string;
  /** Configured flat discount percentage from the assignment assumption (20). */
  discountPercent: typeof METERLINE_COMMITTED_CAPACITY_DISCOUNT_PERCENT;
  /** Realized savings percentage vs. known spend (`20` when spend > 0, `null` when spend is 0). */
  effectiveSavingsPercent: number | null;
  knownMonthlyListSpend: number;
  estimatedMonthlyDiscount: number;
  estimatedCommittedMonthlySpend: number;
  estimatedAnnualizedSavings: number;
  isPartial: boolean;
  calculatedLineCount: number | null;
  excludedLineCount: number;
  warnings: MonthlyWorkloadWarning[];
  assumptions: string[];
}

function assertValidSpend(value: number): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new RangeError(
      "knownMonthlyListSpend must be a finite, non-negative number"
    );
  }
  if (value > MAX_SAFE_USD_SPEND) {
    throw new RangeError(
      `knownMonthlyListSpend exceeds safe monetary calculation limit (${MAX_SAFE_USD_SPEND})`
    );
  }
}

function assertOptionalCount(
  value: number | undefined,
  fieldName: string
): void {
  if (value === undefined) {
    return;
  }
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative safe integer`);
  }
}

/**
 * Eliminates IEEE-754 binary floating-point dust (e.g., `0.3 * 0.2 = 0.060000000000000005`)
 * while preserving 10 decimal places of sub-cent precision.
 */
function normalizeUsd(value: number): number {
  if (value === 0) {
    return 0;
  }
  return Number(value.toFixed(USD_NORMALIZATION_DECIMALS));
}

function deduplicateWarnings(
  warnings: readonly MonthlyWorkloadWarning[]
): MonthlyWorkloadWarning[] {
  const seen = new Set<string>();
  const unique: MonthlyWorkloadWarning[] = [];
  for (const warning of warnings) {
    if (!seen.has(warning.code)) {
      seen.add(warning.code);
      unique.push({ ...warning });
    }
  }
  return unique;
}

function isAnalysisWrapper(
  input: CommittedCapacityInput
): input is { analysis: WorkloadAnalysisResult } {
  return "analysis" in input;
}

/**
 * Pure, synchronous calculator for Meterline's hypothetical committed-capacity
 * pricing scenario based on the assignment's flat 20% off list-price assumption.
 *
 * - Applies exactly 20% off the supplied known monthly list-price spend.
 * - Preserves partial-portfolio status and upstream warnings without mutating inputs.
 * - Never converts unknown/failed workload spend into zero-cost savings.
 * - Explicitly discloses that the 20% rate is an assignment assumption, not
 *   commercially confirmed Meterline pricing.
 */
export function evaluateCommittedCapacity(
  input: CommittedCapacityInput
): CommittedCapacityResult {
  let knownMonthlyListSpend: number;
  let isPartial: boolean;
  let calculatedLineCount: number | null;
  let excludedLineCount: number;
  let warnings: MonthlyWorkloadWarning[];

  if (isAnalysisWrapper(input)) {
    const { analysis } = input;
    knownMonthlyListSpend = analysis.aggregate.totalKnownMonthlySpend;
    isPartial = analysis.aggregate.isPartial;
    calculatedLineCount = analysis.aggregate.calculatedLineCount;
    excludedLineCount =
      analysis.aggregate.unpricedLineCount + analysis.aggregate.errorLineCount;

    const collectedWarnings: MonthlyWorkloadWarning[] = [];
    for (const line of analysis.lines) {
      if (line.status === "calculated") {
        collectedWarnings.push(...line.result.metadata.warnings);
      }
    }
    warnings = deduplicateWarnings(collectedWarnings);
  } else {
    assertOptionalCount(input.calculatedLineCount, "calculatedLineCount");
    assertOptionalCount(input.excludedLineCount, "excludedLineCount");

    knownMonthlyListSpend = input.knownMonthlyListSpend;
    isPartial = input.isPartial ?? false;
    calculatedLineCount = input.calculatedLineCount ?? null;
    excludedLineCount = input.excludedLineCount ?? 0;
    warnings = deduplicateWarnings(input.warnings ?? []);
  }

  assertValidSpend(knownMonthlyListSpend);

  const normalizedSpend = normalizeUsd(knownMonthlyListSpend);
  const discountRate = METERLINE_COMMITTED_CAPACITY_DISCOUNT_PERCENT / 100;

  const estimatedMonthlyDiscount =
    normalizedSpend === 0 ? 0 : normalizeUsd(normalizedSpend * discountRate);
  const estimatedCommittedMonthlySpend =
    normalizedSpend === 0
      ? 0
      : normalizeUsd(normalizedSpend - estimatedMonthlyDiscount);
  const estimatedAnnualizedSavings =
    normalizedSpend === 0
      ? 0
      : normalizeUsd(estimatedMonthlyDiscount * MONTHS_PER_YEAR);

  const effectiveSavingsPercent =
    normalizedSpend > 0 ? METERLINE_COMMITTED_CAPACITY_DISCOUNT_PERCENT : null;

  const assumptions: string[] = [
    "Assignment assumption: applies a flat 20% committed-capacity discount off known monthly list-price token spend (not commercially confirmed Meterline pricing).",
    "Calculated solely against verified known monthly token spend; excludes cache-write charges, hourly cache-storage fees, and any unpriced or failed workload lines.",
    "Must be applied at most once to a selected scenario's known spend; never stack this discount a second time.",
  ];

  if (isPartial) {
    assumptions.push(
      `Partial portfolio: ${excludedLineCount} unpriced or failed workload ${excludedLineCount === 1 ? "line is" : "lines are"} excluded and not treated as zero-cost savings.`
    );
  }

  return {
    isHypotheticalScenario: true,
    scenarioLabel:
      "Hypothetical Meterline committed-capacity scenario (flat 20% assignment assumption)",
    discountPercent: METERLINE_COMMITTED_CAPACITY_DISCOUNT_PERCENT,
    effectiveSavingsPercent,
    knownMonthlyListSpend: normalizedSpend,
    estimatedMonthlyDiscount,
    estimatedCommittedMonthlySpend,
    estimatedAnnualizedSavings,
    isPartial,
    calculatedLineCount,
    excludedLineCount,
    warnings,
    assumptions,
  };
}
