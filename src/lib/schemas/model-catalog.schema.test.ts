import { describe, expect, it } from "vitest";
import {
  modelCatalogEntrySchema,
  timeDependentPricingScheduleSchema,
  type ValidatedModelCatalogEntry,
  type ValidatedTimeDependentPricingSchedule,
} from "@/lib/schemas/model-catalog.schema";

const validTimeDependentSchedule: ValidatedTimeDependentPricingSchedule = {
  timezone: "UTC",
  peakPeriods: [
    {
      daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"],
      startTime: "01:00",
      endTime: "04:00",
    },
    {
      daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"],
      startTime: "06:00",
      endTime: "10:00",
    },
  ],
  peakRates: {
    inputPricePerMillion: 0.3,
    outputPricePerMillion: 1.2,
    cachedInputPricePerMillion: 0.006,
  },
  offPeakRates: {
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.6,
    cachedInputPricePerMillion: 0.003,
  },
  holidayExclusionPolicy: {
    calendar: "cn_public_holidays",
    excludePeakOnHolidays: true,
    notes: "Chinese public holidays are billed at off-peak rates.",
  },
};

const validModelEntry: ValidatedModelCatalogEntry = {
  id: "sample-model-alpha",
  provider: "openai",
  displayName: "Sample Model Alpha",
  tier: "mid_tier",
  supportedTasks: ["chat", "rag_qa", "summarization"],
  contextWindow: 128_000,
  pricing: {
    inputPricePerMillion: 1.5,
    outputPricePerMillion: 6.0,
    cachedInputPricePerMillion: 0.75,
    cacheWritePrices: [
      { durationMinutes: 5, pricePerMillion: 1.8 },
      { durationMinutes: 60, pricePerMillion: 3.0 },
    ],
    batchInputPricePerMillion: 0.75,
    batchOutputPricePerMillion: 3.0,
    currency: "USD",
    effectiveDate: "2026-01-15",
    sourceUrl: "https://example.com/pricing",
  },
  isActive: true,
};

describe("modelCatalogEntrySchema", () => {
  it("accepts a valid model entry without an optional time-dependent schedule", () => {
    const result = modelCatalogEntrySchema.safeParse(validModelEntry);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.pricing.timeDependentSchedule).toBeUndefined();
      expect(result.data.pricing.cacheWritePrices).toHaveLength(2);
      expect(result.data.pricing.batchInputPricePerMillion).toBe(0.75);
      expect(result.data.pricing.batchOutputPricePerMillion).toBe(3.0);
    }
  });

  it("accepts a valid model entry with a time-dependent pricing schedule", () => {
    const result = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        timeDependentSchedule: validTimeDependentSchedule,
      },
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(
        result.data.pricing.timeDependentSchedule?.holidayExclusionPolicy
          .calendar
      ).toBe("cn_public_holidays");
    }
  });

  it("accepts a valid model entry with missing optional caching and batch fields", () => {
    const result = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        inputPricePerMillion: 1.5,
        outputPricePerMillion: 6.0,
        currency: "USD",
        effectiveDate: "2026-01-15",
        sourceUrl: "https://example.com/pricing",
      },
    });

    expect(result.success).toBe(true);
  });

  it("rejects an invalid cache-write duration (zero, negative, or non-integer)", () => {
    const zeroDuration = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        cacheWritePrices: [{ durationMinutes: 0, pricePerMillion: 1.8 }],
      },
    });
    const fractionalDuration = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        cacheWritePrices: [{ durationMinutes: 5.5, pricePerMillion: 1.8 }],
      },
    });

    expect(zeroDuration.success).toBe(false);
    expect(fractionalDuration.success).toBe(false);
  });

  it("rejects negative batch input or output prices", () => {
    const negativeBatchInput = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        batchInputPricePerMillion: -0.25,
      },
    });
    const negativeBatchOutput = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        batchOutputPricePerMillion: -1.0,
      },
    });

    expect(negativeBatchInput.success).toBe(false);
    expect(negativeBatchOutput.success).toBe(false);
  });

  it("rejects an invalid provider", () => {
    const result = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      provider: "unknown_provider",
    });

    expect(result.success).toBe(false);
  });

  it("rejects negative standard or cached pricing values", () => {
    const negativeInput = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        inputPricePerMillion: -0.5,
      },
    });
    const negativeCached = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        cachedInputPricePerMillion: -0.1,
      },
    });
    const negativeCacheWrite = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        cacheWritePrices: [{ durationMinutes: 5, pricePerMillion: -0.2 }],
      },
    });

    expect(negativeInput.success).toBe(false);
    expect(negativeCached.success).toBe(false);
    expect(negativeCacheWrite.success).toBe(false);
  });

  it("rejects an invalid context window (zero, negative, or non-integer)", () => {
    const zeroContext = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      contextWindow: 0,
    });
    const fractionalContext = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      contextWindow: 32_000.5,
    });

    expect(zeroContext.success).toBe(false);
    expect(fractionalContext.success).toBe(false);
  });

  it("rejects a non-HTTPS or malformed source URL", () => {
    const httpUrl = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        sourceUrl: "http://example.com/pricing",
      },
    });
    const invalidUrl = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        sourceUrl: "not-a-url",
      },
    });

    expect(httpUrl.success).toBe(false);
    expect(invalidUrl.success).toBe(false);
  });

  it("rejects an invalid effective date", () => {
    const malformedDate = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        effectiveDate: "15-01-2026",
      },
    });
    const impossibleDate = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        effectiveDate: "2026-02-30",
      },
    });

    expect(malformedDate.success).toBe(false);
    expect(impossibleDate.success).toBe(false);
  });
});

describe("timeDependentPricingScheduleSchema", () => {
  it("accepts adjacent non-overlapping peak periods and separate-day periods", () => {
    const result = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      peakPeriods: [
        {
          daysOfWeek: ["monday"],
          startTime: "01:00",
          endTime: "04:00",
        },
        {
          daysOfWeek: ["monday"],
          startTime: "04:00",
          endTime: "08:00",
        },
        {
          daysOfWeek: ["tuesday"],
          startTime: "01:00",
          endTime: "24:00",
        },
      ],
    });

    expect(result.success).toBe(true);
  });

  it("rejects invalid UTC time formats or inverted time ranges", () => {
    const badFormat = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      peakPeriods: [
        {
          daysOfWeek: ["monday"],
          startTime: "1:00",
          endTime: "04:00",
        },
      ],
    });
    const outOfRange = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      peakPeriods: [
        {
          daysOfWeek: ["monday"],
          startTime: "01:00",
          endTime: "25:00",
        },
      ],
    });
    const inverted = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      peakPeriods: [
        {
          daysOfWeek: ["monday"],
          startTime: "10:00",
          endTime: "06:00",
        },
      ],
    });

    expect(badFormat.success).toBe(false);
    expect(outOfRange.success).toBe(false);
    expect(inverted.success).toBe(false);
  });

  it("rejects invalid, empty, or duplicate days of the week", () => {
    const invalidDay = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      peakPeriods: [
        {
          daysOfWeek: ["funday"],
          startTime: "01:00",
          endTime: "04:00",
        },
      ],
    });
    const emptyDays = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      peakPeriods: [
        {
          daysOfWeek: [],
          startTime: "01:00",
          endTime: "04:00",
        },
      ],
    });
    const duplicateDay = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      peakPeriods: [
        {
          daysOfWeek: ["monday", "monday"],
          startTime: "01:00",
          endTime: "04:00",
        },
      ],
    });

    expect(invalidDay.success).toBe(false);
    expect(emptyDays.success).toBe(false);
    expect(duplicateDay.success).toBe(false);
  });

  it("rejects missing peak or off-peak token rates", () => {
    const missingPeak = timeDependentPricingScheduleSchema.safeParse({
      timezone: "UTC",
      peakPeriods: validTimeDependentSchedule.peakPeriods,
      offPeakRates: validTimeDependentSchedule.offPeakRates,
      holidayExclusionPolicy: validTimeDependentSchedule.holidayExclusionPolicy,
    });
    const missingOffPeakOutput = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      offPeakRates: {
        inputPricePerMillion: 0.15,
      },
    });

    expect(missingPeak.success).toBe(false);
    expect(missingOffPeakOutput.success).toBe(false);
  });

  it("rejects empty peak period schedules", () => {
    const result = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      peakPeriods: [],
    });

    expect(result.success).toBe(false);
  });

  it("rejects overlapping peak periods on the same day", () => {
    const result = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      peakPeriods: [
        {
          daysOfWeek: ["monday", "tuesday"],
          startTime: "01:00",
          endTime: "05:00",
        },
        {
          daysOfWeek: ["tuesday", "wednesday"],
          startTime: "04:30",
          endTime: "08:00",
        },
      ],
    });

    expect(result.success).toBe(false);
  });

  it("rejects contradictory holiday exclusion policy when calendar is none", () => {
    const result = timeDependentPricingScheduleSchema.safeParse({
      ...validTimeDependentSchedule,
      holidayExclusionPolicy: {
        calendar: "none",
        excludePeakOnHolidays: true,
      },
    });

    expect(result.success).toBe(false);
  });
});

describe("extended ModelPricing conditions", () => {
  it("accepts valid long-context pricing with optional cache writes and batch rates", () => {
    const result = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        longContextPricing: {
          thresholdInputTokens: 272_000,
          rates: {
            inputPricePerMillion: 4.0,
            outputPricePerMillion: 20.0,
            cachedInputPricePerMillion: 0.2,
          },
          cacheWritePrices: [
            { durationMinutes: 30, pricePerMillion: 5.0 },
            { durationMinutes: 720, pricePerMillion: 10.0 },
          ],
          batchInputPricePerMillion: 2.0,
          batchOutputPricePerMillion: 10.0,
        },
      },
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(
        result.data.pricing.longContextPricing?.thresholdInputTokens
      ).toBe(272_000);
    }
  });

  it("rejects invalid long-context pricing (non-positive threshold, missing rates, or negative prices)", () => {
    const zeroThreshold = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        longContextPricing: {
          thresholdInputTokens: 0,
          rates: {
            inputPricePerMillion: 4.0,
            outputPricePerMillion: 20.0,
          },
        },
      },
    });
    const fractionalThreshold = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        longContextPricing: {
          thresholdInputTokens: 100_000.5,
          rates: {
            inputPricePerMillion: 4.0,
            outputPricePerMillion: 20.0,
          },
        },
      },
    });
    const negativeBatch = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        longContextPricing: {
          thresholdInputTokens: 100_000,
          rates: {
            inputPricePerMillion: 4.0,
            outputPricePerMillion: 20.0,
          },
          batchOutputPricePerMillion: -1.0,
        },
      },
    });

    expect(zeroThreshold.success).toBe(false);
    expect(fractionalThreshold.success).toBe(false);
    expect(negativeBatch.success).toBe(false);
  });

  it("accepts distinct batch cached-input and batch cache-write rates and rejects negative values", () => {
    const validBatchCaching = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        batchCachedInputPricePerMillion: 0.05,
        batchCacheWritePrices: [
          { durationMinutes: 30, pricePerMillion: 1.25 },
          { durationMinutes: 720, pricePerMillion: 2.5 },
        ],
      },
    });
    const negativeBatchCached = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        batchCachedInputPricePerMillion: -0.01,
      },
    });
    const negativeBatchCacheWrite = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        batchCacheWritePrices: [
          { durationMinutes: 30, pricePerMillion: -0.5 },
        ],
      },
    });

    expect(validBatchCaching.success).toBe(true);
    expect(negativeBatchCached.success).toBe(false);
    expect(negativeBatchCacheWrite.success).toBe(false);
  });

  it("accepts both true and false values for batchStacksWithCaching", () => {
    const stackingTrue = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        batchStacksWithCaching: true,
      },
    });
    const stackingFalse = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        batchStacksWithCaching: false,
      },
    });

    expect(stackingTrue.success).toBe(true);
    expect(stackingFalse.success).toBe(true);
    if (stackingTrue.success && stackingFalse.success) {
      expect(stackingTrue.data.pricing.batchStacksWithCaching).toBe(true);
      expect(stackingFalse.data.pricing.batchStacksWithCaching).toBe(false);
    }
  });

  it("validates cacheStoragePricePerMillionPerHour as non-negative", () => {
    const validStorage = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        cacheStoragePricePerMillionPerHour: 0.5,
      },
    });
    const zeroStorage = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        cacheStoragePricePerMillionPerHour: 0,
      },
    });
    const negativeStorage = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        cacheStoragePricePerMillionPerHour: -0.25,
      },
    });

    expect(validStorage.success).toBe(true);
    expect(zeroStorage.success).toBe(true);
    expect(negativeStorage.success).toBe(false);
  });

  it("validates validUntil as a strict calendar date later than effectiveDate", () => {
    const validRange = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        effectiveDate: "2026-12-17",
        validUntil: "2026-12-31",
      },
    });
    const equalDate = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        effectiveDate: "2026-12-17",
        validUntil: "2026-12-17",
      },
    });
    const earlierDate = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        effectiveDate: "2026-12-17",
        validUntil: "2026-12-01",
      },
    });
    const impossibleDate = modelCatalogEntrySchema.safeParse({
      ...validModelEntry,
      pricing: {
        ...validModelEntry.pricing,
        effectiveDate: "2026-12-17",
        validUntil: "2027-02-30",
      },
    });

    expect(validRange.success).toBe(true);
    expect(equalDate.success).toBe(false);
    expect(earlierDate.success).toBe(false);
    expect(impossibleDate.success).toBe(false);
  });
});
