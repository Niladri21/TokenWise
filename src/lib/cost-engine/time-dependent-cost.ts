import {
  calculateStandardTokenCost,
  type StandardTokenRates,
} from "@/lib/cost-engine/standard-cost";
import type {
  DayOfWeek,
  HolidayCalendarId,
  HolidayExclusionPolicy,
  PeakPricingPeriod,
  PricingTimezone,
} from "@/types";

/** Pricing period applied to a request. */
export type TimeDependentPricingPeriod = "peak" | "off_peak" | "standard";

/** Holiday resolution status for the request date. */
export type HolidayStatus =
  | "not_applicable"
  | "holiday"
  | "non_holiday"
  | "unknown";

/**
 * Time-dependent schedule accepted by `calculateTimeDependentCost`.
 * Structurally compatible with `TimeDependentPricingSchedule`, with `offPeakRates`
 * optional so callers can omit off-peak pricing and fall back to standard rates.
 */
export interface TimeDependentScheduleConfig {
  timezone: PricingTimezone;
  peakPeriods: readonly PeakPricingPeriod[];
  peakRates: StandardTokenRates;
  offPeakRates?: StandardTokenRates;
  holidayExclusionPolicy: HolidayExclusionPolicy;
}

export interface TimeDependentCostInput {
  /** Non-negative safe integer count of input tokens. */
  inputTokens: number;
  /** Non-negative safe integer count of output tokens. */
  outputTokens: number;
  /** Standard fallback input/output rates in USD per 1,000,000 tokens. */
  standardRates: StandardTokenRates;
  /** Optional time-dependent pricing schedule. */
  schedule?: TimeDependentScheduleConfig;
  /** Explicit ISO 8601 request timestamp including UTC `Z` or numeric offset. */
  requestTimestamp: string;
  /** Optional list of holiday dates in strict `YYYY-MM-DD` format. */
  holidayDates?: readonly string[];
}

export interface TimeDependentCostResult {
  /** Applied pricing period: `"peak"`, `"off_peak"`, or `"standard"`. */
  appliedPricingPeriod: TimeDependentPricingPeriod;
  /** Exact input/output rates applied to the request. */
  appliedRates: StandardTokenRates;
  /** Request input token cost in USD (unrounded). */
  inputCost: number;
  /** Request output token cost in USD (unrounded). */
  outputCost: number;
  /** Request total cost in USD (unrounded). */
  totalCost: number;
  /** True when a peak or off-peak rate from the schedule was applied. */
  isTimeDependentApplied: boolean;
  /** Explicit holiday evaluation status for the request's UTC date. */
  holidayStatus: HolidayStatus;
  /** Clear explanation of the pricing decision. */
  reason: string;
}

const VALID_DAYS = new Set<DayOfWeek>([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

const VALID_HOLIDAY_CALENDARS = new Set<HolidayCalendarId>([
  "none",
  "cn_public_holidays",
]);

const UTC_DAY_NAMES: readonly DayOfWeek[] = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.(\d{1,9}))?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
const START_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const END_TIME_PATTERN = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/;

const MS_PER_MINUTE = 60_000;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
  );
}

function assertValidIsoDate(value: string, fieldName: string): void {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    throw new RangeError(`${fieldName} must be a valid YYYY-MM-DD date string`);
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) {
    throw new RangeError(`${fieldName} is not a valid calendar date: ${value}`);
  }
}

function parseIsoTimestampToUtc(timestamp: string): {
  utcDate: string;
  utcDay: DayOfWeek;
  utcMsOfDay: number;
} {
  const match = ISO_TIMESTAMP_PATTERN.exec(timestamp);
  if (!match) {
    throw new RangeError(
      "requestTimestamp must be a valid ISO 8601 timestamp with an explicit timezone (Z or ±HH:mm)"
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) {
    throw new RangeError(
      `requestTimestamp contains an invalid calendar date: ${timestamp}`
    );
  }

  const parsedMs = Date.parse(timestamp);
  if (!Number.isFinite(parsedMs)) {
    throw new RangeError(`requestTimestamp could not be parsed: ${timestamp}`);
  }

  const date = new Date(parsedMs);
  const utcYear = String(date.getUTCFullYear()).padStart(4, "0");
  const utcMonth = String(date.getUTCMonth() + 1).padStart(2, "0");
  const utcDayOfMonth = String(date.getUTCDate()).padStart(2, "0");
  const utcDay = UTC_DAY_NAMES[date.getUTCDay()];

  if (!utcDay) {
    throw new RangeError("Failed to resolve UTC weekday from requestTimestamp");
  }

  const utcMsOfDay =
    date.getUTCHours() * 3_600_000 +
    date.getUTCMinutes() * MS_PER_MINUTE +
    date.getUTCSeconds() * 1_000 +
    date.getUTCMilliseconds();

  return {
    utcDate: `${utcYear}-${utcMonth}-${utcDayOfMonth}`,
    utcDay,
    utcMsOfDay,
  };
}

function parseTimeToMs(value: string): number {
  const [hoursStr, minutesStr] = value.split(":");
  return (Number(hoursStr) * 60 + Number(minutesStr)) * MS_PER_MINUTE;
}

function assertNonNegativeSafeInteger(value: number, fieldName: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative safe integer`);
  }
}

function assertNonNegativeFiniteNumber(value: number, fieldName: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a finite, non-negative number`);
  }
}

function assertValidRates(rates: StandardTokenRates, prefix: string): void {
  assertNonNegativeFiniteNumber(
    rates.inputPricePerMillion,
    `${prefix}.inputPricePerMillion`
  );
  assertNonNegativeFiniteNumber(
    rates.outputPricePerMillion,
    `${prefix}.outputPricePerMillion`
  );
}

function validateSchedule(schedule: TimeDependentScheduleConfig): void {
  if (schedule.timezone !== "UTC") {
    throw new RangeError(
      `Unsupported schedule timezone: ${String(schedule.timezone)}. Only "UTC" is supported.`
    );
  }

  assertValidRates(schedule.peakRates, "schedule.peakRates");
  if (schedule.offPeakRates !== undefined) {
    assertValidRates(schedule.offPeakRates, "schedule.offPeakRates");
  }

  const policy = schedule.holidayExclusionPolicy;
  if (!VALID_HOLIDAY_CALENDARS.has(policy.calendar)) {
    throw new RangeError(
      `Invalid holidayExclusionPolicy.calendar: ${String(policy.calendar)}`
    );
  }
  if (typeof policy.excludePeakOnHolidays !== "boolean") {
    throw new RangeError(
      "holidayExclusionPolicy.excludePeakOnHolidays must be a boolean"
    );
  }
  if (policy.excludePeakOnHolidays && policy.calendar === "none") {
    throw new RangeError(
      'holidayExclusionPolicy.calendar cannot be "none" when excludePeakOnHolidays is enabled'
    );
  }

  if (!Array.isArray(schedule.peakPeriods) || schedule.peakPeriods.length === 0) {
    throw new RangeError("schedule.peakPeriods must contain at least one period");
  }

  const intervalsByDay = new Map<
    DayOfWeek,
    Array<{ startMs: number; endMs: number }>
  >();

  for (const period of schedule.peakPeriods) {
    if (!Array.isArray(period.daysOfWeek) || period.daysOfWeek.length === 0) {
      throw new RangeError(
        "Each peak period must include at least one day of the week"
      );
    }

    const seenDays = new Set<DayOfWeek>();
    for (const day of period.daysOfWeek) {
      if (!VALID_DAYS.has(day)) {
        throw new RangeError(`Invalid day of the week in peak period: ${String(day)}`);
      }
      if (seenDays.has(day)) {
        throw new RangeError(`Duplicate day of the week in peak period: ${day}`);
      }
      seenDays.add(day);
    }

    if (!START_TIME_PATTERN.test(period.startTime)) {
      throw new RangeError(
        `Invalid peak period startTime (expected 00:00–23:59): ${period.startTime}`
      );
    }
    if (!END_TIME_PATTERN.test(period.endTime)) {
      throw new RangeError(
        `Invalid peak period endTime (expected 00:01–24:00): ${period.endTime}`
      );
    }

    const startMs = parseTimeToMs(period.startTime);
    const endMs = parseTimeToMs(period.endTime);
    if (startMs >= endMs) {
      throw new RangeError(
        `Peak period endTime (${period.endTime}) must be later than startTime (${period.startTime})`
      );
    }

    for (const day of period.daysOfWeek) {
      const existing = intervalsByDay.get(day) ?? [];
      existing.push({ startMs, endMs });
      intervalsByDay.set(day, existing);
    }
  }

  for (const [day, intervals] of intervalsByDay.entries()) {
    intervals.sort((a, b) => a.startMs - b.startMs);
    for (let i = 1; i < intervals.length; i += 1) {
      const prev = intervals[i - 1];
      const curr = intervals[i];
      if (prev && curr && curr.startMs < prev.endMs) {
        throw new RangeError(
          `Overlapping peak periods detected on ${day}`
        );
      }
    }
  }
}

function isInPeakWindow(
  periods: readonly PeakPricingPeriod[],
  utcDay: DayOfWeek,
  utcMsOfDay: number
): boolean {
  for (const period of periods) {
    if (!period.daysOfWeek.includes(utcDay)) {
      continue;
    }
    const startMs = parseTimeToMs(period.startTime);
    const endMs = parseTimeToMs(period.endTime);
    if (utcMsOfDay >= startMs && utcMsOfDay < endMs) {
      return true;
    }
  }
  return false;
}

/**
 * Pure helper that computes token costs using an optional UTC time-dependent
 * pricing schedule and explicit holiday-exclusion metadata.
 * - Uses half-open UTC peak windows `[start, end)`.
 * - Never silently applies peak rates when a required holiday calendar has no
 *   supplied holiday data.
 * - Delegates all monetary math to `calculateStandardTokenCost`.
 */
export function calculateTimeDependentCost({
  inputTokens,
  outputTokens,
  standardRates,
  schedule,
  requestTimestamp,
  holidayDates,
}: TimeDependentCostInput): TimeDependentCostResult {
  assertNonNegativeSafeInteger(inputTokens, "inputTokens");
  assertNonNegativeSafeInteger(outputTokens, "outputTokens");
  assertValidRates(standardRates, "standardRates");

  const { utcDate, utcDay, utcMsOfDay } =
    parseIsoTimestampToUtc(requestTimestamp);

  const holidayDateSet = new Set<string>();
  if (holidayDates !== undefined) {
    for (const dateStr of holidayDates) {
      assertValidIsoDate(dateStr, "holidayDates[]");
      holidayDateSet.add(dateStr);
    }
  }

  if (schedule === undefined) {
    const appliedRates: StandardTokenRates = {
      inputPricePerMillion: standardRates.inputPricePerMillion,
      outputPricePerMillion: standardRates.outputPricePerMillion,
    };
    const { inputCost, outputCost, totalCost } = calculateStandardTokenCost({
      inputTokens,
      outputTokens,
      rates: appliedRates,
    });

    return {
      appliedPricingPeriod: "standard",
      appliedRates,
      inputCost,
      outputCost,
      totalCost,
      isTimeDependentApplied: false,
      holidayStatus: "not_applicable",
      reason: "No time-dependent pricing schedule supplied; applied standard rates.",
    };
  }

  validateSchedule(schedule);

  const inPeakWindow = isInPeakWindow(schedule.peakPeriods, utcDay, utcMsOfDay);
  const { excludePeakOnHolidays, calendar } = schedule.holidayExclusionPolicy;

  let holidayStatus: HolidayStatus = "not_applicable";
  if (excludePeakOnHolidays) {
    if (holidayDates === undefined) {
      holidayStatus = "unknown";
    } else if (holidayDateSet.has(utcDate)) {
      holidayStatus = "holiday";
    } else {
      holidayStatus = "non_holiday";
    }
  }

  let appliedPricingPeriod: TimeDependentPricingPeriod;
  let selectedRates: StandardTokenRates;
  let isTimeDependentApplied: boolean;
  let reason: string;

  if (inPeakWindow) {
    if (holidayStatus === "unknown") {
      appliedPricingPeriod = "standard";
      selectedRates = standardRates;
      isTimeDependentApplied = false;
      reason = `Request UTC date ${utcDate} falls in a peak window, but holiday data for "${calendar}" is unavailable; fell back to standard rates instead of assuming a working day.`;
    } else if (holidayStatus === "holiday") {
      if (schedule.offPeakRates !== undefined) {
        appliedPricingPeriod = "off_peak";
        selectedRates = schedule.offPeakRates;
        isTimeDependentApplied = true;
        reason = `Request UTC date ${utcDate} is a holiday in "${calendar}"; excluded from peak pricing and applied off-peak rates.`;
      } else {
        appliedPricingPeriod = "standard";
        selectedRates = standardRates;
        isTimeDependentApplied = false;
        reason = `Request UTC date ${utcDate} is a holiday in "${calendar}", but off-peak rates are unavailable; fell back to standard rates.`;
      }
    } else {
      appliedPricingPeriod = "peak";
      selectedRates = schedule.peakRates;
      isTimeDependentApplied = true;
      reason = `Request falls within a scheduled UTC peak window on ${utcDay} (${utcDate}); applied peak rates.`;
    }
  } else if (schedule.offPeakRates !== undefined) {
    appliedPricingPeriod = "off_peak";
    selectedRates = schedule.offPeakRates;
    isTimeDependentApplied = true;
    reason =
      holidayStatus === "unknown"
        ? `Request on ${utcDay} (${utcDate}) is outside scheduled UTC peak windows; applied off-peak rates (holiday status unknown).`
        : `Request on ${utcDay} (${utcDate}) is outside scheduled UTC peak windows; applied off-peak rates.`;
  } else {
    appliedPricingPeriod = "standard";
    selectedRates = standardRates;
    isTimeDependentApplied = false;
    reason = `Request on ${utcDay} (${utcDate}) is outside scheduled UTC peak windows, but off-peak rates are unavailable; fell back to standard rates.`;
  }

  const appliedRates: StandardTokenRates = {
    inputPricePerMillion: selectedRates.inputPricePerMillion,
    outputPricePerMillion: selectedRates.outputPricePerMillion,
  };

  const { inputCost, outputCost, totalCost } = calculateStandardTokenCost({
    inputTokens,
    outputTokens,
    rates: appliedRates,
  });

  return {
    appliedPricingPeriod,
    appliedRates,
    inputCost,
    outputCost,
    totalCost,
    isTimeDependentApplied,
    holidayStatus,
    reason,
  };
}
