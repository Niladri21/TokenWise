import { z } from "zod";
import {
  llmProviderSchema,
  taskTypeSchema,
} from "@/lib/schemas/workload.schema";
import type {
  CacheWritePrice,
  DayOfWeek,
  HolidayCalendarId,
  HolidayExclusionPolicy,
  LongContextPricing,
  ModelCatalogEntry,
  ModelPricing,
  ModelTier,
  PeakPricingPeriod,
  PricingTimezone,
  TimeDependentPricingSchedule,
  TokenRateCard,
} from "@/types";

const MODEL_TIERS = [
  "flagship",
  "mid_tier",
  "budget",
] as const satisfies readonly [ModelTier, ...ModelTier[]];

const PRICING_TIMEZONES = ["UTC"] as const satisfies readonly [
  PricingTimezone,
  ...PricingTimezone[],
];

const DAYS_OF_WEEK = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const satisfies readonly [DayOfWeek, ...DayOfWeek[]];

const HOLIDAY_CALENDARS = [
  "none",
  "cn_public_holidays",
] as const satisfies readonly [HolidayCalendarId, ...HolidayCalendarId[]];

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const START_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const END_TIME_PATTERN = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/;

function isValidIsoDate(value: string): boolean {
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

function parseTimeToMinutes(value: string): number {
  const [hoursStr, minutesStr] = value.split(":");
  return Number(hoursStr) * 60 + Number(minutesStr);
}

function hasOverlappingPeakPeriods(periods: PeakPricingPeriod[]): boolean {
  const intervalsByDay = new Map<
    DayOfWeek,
    Array<{ start: number; end: number }>
  >();

  for (const period of periods) {
    const start = parseTimeToMinutes(period.startTime);
    const end = parseTimeToMinutes(period.endTime);

    for (const day of period.daysOfWeek) {
      const existing = intervalsByDay.get(day) ?? [];
      existing.push({ start, end });
      intervalsByDay.set(day, existing);
    }
  }

  for (const intervals of intervalsByDay.values()) {
    intervals.sort((a, b) => a.start - b.start);
    for (let i = 1; i < intervals.length; i += 1) {
      const previous = intervals[i - 1];
      const current = intervals[i];
      if (previous && current && current.start < previous.end) {
        return true;
      }
    }
  }

  return false;
}

export const modelTierSchema = z.enum(MODEL_TIERS);
export const pricingTimezoneSchema = z.enum(PRICING_TIMEZONES);
export const dayOfWeekSchema = z.enum(DAYS_OF_WEEK);
export const holidayCalendarIdSchema = z.enum(HOLIDAY_CALENDARS);

export const tokenRateCardSchema = z.object({
  inputPricePerMillion: z
    .number()
    .min(0, "Input price per million tokens must be non-negative"),
  outputPricePerMillion: z
    .number()
    .min(0, "Output price per million tokens must be non-negative"),
  cachedInputPricePerMillion: z
    .number()
    .min(0, "Cached input price per million tokens must be non-negative")
    .optional(),
}) satisfies z.ZodType<TokenRateCard>;

export const holidayExclusionPolicySchema = z
  .object({
    calendar: holidayCalendarIdSchema,
    excludePeakOnHolidays: z.boolean(),
    notes: z.string().trim().min(1).optional(),
  })
  .refine(
    (policy) => !(policy.excludePeakOnHolidays && policy.calendar === "none"),
    {
      message:
        "Holiday calendar must be specified when excludePeakOnHolidays is enabled",
      path: ["calendar"],
    }
  ) satisfies z.ZodType<HolidayExclusionPolicy>;

export const peakPricingPeriodSchema = z
  .object({
    daysOfWeek: z
      .array(dayOfWeekSchema)
      .min(1, "At least one day of the week is required")
      .refine(
        (days) => new Set(days).size === days.length,
        "Duplicate days of the week are not allowed in a peak period"
      ),
    startTime: z
      .string()
      .regex(
        START_TIME_PATTERN,
        "Start time must be a valid 24-hour HH:mm time (00:00–23:59)"
      ),
    endTime: z
      .string()
      .regex(
        END_TIME_PATTERN,
        "End time must be a valid 24-hour HH:mm time (00:01–24:00)"
      ),
  })
  .refine(
    (period) =>
      parseTimeToMinutes(period.startTime) < parseTimeToMinutes(period.endTime),
    {
      message: "End time must be later than start time",
      path: ["endTime"],
    }
  ) satisfies z.ZodType<PeakPricingPeriod>;

export const timeDependentPricingScheduleSchema = z
  .object({
    timezone: pricingTimezoneSchema,
    peakPeriods: z
      .array(peakPricingPeriodSchema)
      .min(1, "At least one peak period is required"),
    peakRates: tokenRateCardSchema,
    offPeakRates: tokenRateCardSchema,
    holidayExclusionPolicy: holidayExclusionPolicySchema,
  })
  .refine((schedule) => !hasOverlappingPeakPeriods(schedule.peakPeriods), {
    message: "Peak periods must not overlap on the same day of the week",
    path: ["peakPeriods"],
  }) satisfies z.ZodType<TimeDependentPricingSchedule>;

export const cacheWritePriceSchema = z.object({
  durationMinutes: z
    .number()
    .int("Cache write duration must be an integer")
    .positive("Cache write duration must be a positive integer"),
  pricePerMillion: z
    .number()
    .min(0, "Cache write price per million tokens must be non-negative"),
}) satisfies z.ZodType<CacheWritePrice>;

export const longContextPricingSchema = z.object({
  thresholdInputTokens: z
    .number()
    .int("Long-context threshold must be an integer")
    .positive("Long-context threshold must be a positive integer"),
  rates: tokenRateCardSchema,
  cacheWritePrices: z.array(cacheWritePriceSchema).optional(),
  batchInputPricePerMillion: z
    .number()
    .min(
      0,
      "Long-context batch input price per million tokens must be non-negative"
    )
    .optional(),
  batchOutputPricePerMillion: z
    .number()
    .min(
      0,
      "Long-context batch output price per million tokens must be non-negative"
    )
    .optional(),
}) satisfies z.ZodType<LongContextPricing>;

export const modelPricingSchema = tokenRateCardSchema
  .extend({
    cacheWritePrices: z.array(cacheWritePriceSchema).optional(),
    cacheStoragePricePerMillionPerHour: z
      .number()
      .min(
        0,
        "Cache storage price per million tokens per hour must be non-negative"
      )
      .optional(),
    batchInputPricePerMillion: z
      .number()
      .min(0, "Batch input price per million tokens must be non-negative")
      .optional(),
    batchOutputPricePerMillion: z
      .number()
      .min(0, "Batch output price per million tokens must be non-negative")
      .optional(),
    batchCachedInputPricePerMillion: z
      .number()
      .min(
        0,
        "Batch cached input price per million tokens must be non-negative"
      )
      .optional(),
    batchCacheWritePrices: z.array(cacheWritePriceSchema).optional(),
    batchStacksWithCaching: z.boolean().optional(),
    longContextPricing: longContextPricingSchema.optional(),
    timeDependentSchedule: timeDependentPricingScheduleSchema.optional(),
    currency: z.literal("USD"),
    effectiveDate: z
      .string()
      .refine(
        isValidIsoDate,
        "Effective date must be a valid YYYY-MM-DD date string"
      ),
    validUntil: z
      .string()
      .refine(
        isValidIsoDate,
        "Valid-until date must be a valid YYYY-MM-DD date string"
      )
      .optional(),
    sourceUrl: z
      .string()
      .url("Source URL must be a valid URL")
      .refine(isHttpsUrl, "Source URL must use HTTPS"),
  })
  .refine(
    (pricing) =>
      pricing.validUntil === undefined ||
      pricing.validUntil > pricing.effectiveDate,
    {
      message: "Valid-until date must be later than effectiveDate",
      path: ["validUntil"],
    }
  ) satisfies z.ZodType<ModelPricing>;

export const modelCatalogEntrySchema = z.object({
  id: z.string().trim().min(1, "Model ID is required"),
  provider: llmProviderSchema,
  displayName: z.string().trim().min(1, "Display name is required"),
  tier: modelTierSchema,
  supportedTasks: z
    .array(taskTypeSchema)
    .min(1, "At least one supported task is required"),
  contextWindow: z
    .number()
    .int("Context window must be an integer")
    .positive("Context window must be a positive integer"),
  pricing: modelPricingSchema,
  isActive: z.boolean(),
}) satisfies z.ZodType<ModelCatalogEntry>;

export type ValidatedTokenRateCard = z.infer<typeof tokenRateCardSchema>;
export type ValidatedLongContextPricing = z.infer<
  typeof longContextPricingSchema
>;
export type ValidatedTimeDependentPricingSchedule = z.infer<
  typeof timeDependentPricingScheduleSchema
>;
export type ValidatedModelPricing = z.infer<typeof modelPricingSchema>;
export type ValidatedModelCatalogEntry = z.infer<
  typeof modelCatalogEntrySchema
>;
