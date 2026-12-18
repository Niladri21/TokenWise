import { describe, expect, it } from "vitest";
import {
  calculateTimeDependentCost,
  type TimeDependentScheduleConfig,
} from "@/lib/cost-engine/time-dependent-cost";

const standardRates = {
  inputPricePerMillion: 0.3,
  outputPricePerMillion: 1.2,
};

const deepSeekLikeSchedule: TimeDependentScheduleConfig = {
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
  },
  offPeakRates: {
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.6,
  },
  holidayExclusionPolicy: {
    calendar: "cn_public_holidays",
    excludePeakOnHolidays: true,
  },
};

describe("calculateTimeDependentCost", () => {
  it("applies standard rates when no schedule is supplied", () => {
    const result = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 500_000,
      standardRates,
      requestTimestamp: "2026-12-16T02:00:00Z",
    });

    expect(result.appliedPricingPeriod).toBe("standard");
    expect(result.isTimeDependentApplied).toBe(false);
    expect(result.holidayStatus).toBe("not_applicable");
    expect(result.appliedRates).toEqual(standardRates);
    expect(result.inputCost).toBeCloseTo(0.3, 10);
    expect(result.outputCost).toBeCloseTo(0.6, 10);
    expect(result.totalCost).toBeCloseTo(0.9, 10);
  });

  it("enforces half-open [start, end) peak window boundaries", () => {
    // 2026-12-16 is a Wednesday
    const atStart = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 0,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-16T01:00:00Z",
      holidayDates: [],
    });

    const justBeforeEnd = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 0,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-16T03:59:59.999Z",
      holidayDates: [],
    });

    const atEnd = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 0,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-16T04:00:00Z",
      holidayDates: [],
    });

    expect(atStart.appliedPricingPeriod).toBe("peak");
    expect(justBeforeEnd.appliedPricingPeriod).toBe("peak");
    expect(atEnd.appliedPricingPeriod).toBe("off_peak");
    expect(atStart.inputCost).toBeCloseTo(0.3, 10);
    expect(atEnd.inputCost).toBeCloseTo(0.15, 10);
  });

  it("applies peak rates inside peak windows and off-peak rates outside peak windows", () => {
    const insidePeak = calculateTimeDependentCost({
      inputTokens: 2_000_000,
      outputTokens: 500_000,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-16T07:30:00Z",
      holidayDates: [],
    });

    const outsidePeak = calculateTimeDependentCost({
      inputTokens: 2_000_000,
      outputTokens: 500_000,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-16T05:00:00Z",
      holidayDates: [],
    });

    expect(insidePeak.appliedPricingPeriod).toBe("peak");
    expect(insidePeak.isTimeDependentApplied).toBe(true);
    expect(insidePeak.totalCost).toBeCloseTo(1.2, 10);

    expect(outsidePeak.appliedPricingPeriod).toBe("off_peak");
    expect(outsidePeak.isTimeDependentApplied).toBe(true);
    expect(outsidePeak.totalCost).toBeCloseTo(0.6, 10);
  });

  it("distinguishes weekday peak hours from weekend off-peak hours", () => {
    // 2026-12-19 is a Saturday
    const weekend = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-19T02:00:00Z",
      holidayDates: [],
    });

    expect(weekend.appliedPricingPeriod).toBe("off_peak");
    expect(weekend.isTimeDependentApplied).toBe(true);
    expect(weekend.totalCost).toBeCloseTo(0.75, 10);
  });

  it("converts offset timestamps to UTC including date rollover across midnight", () => {
    // 2026-12-15T21:30:00-05:00 === 2026-12-16T02:30:00Z (Wednesday peak in UTC)
    const rolledIntoPeak = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 0,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-15T21:30:00-05:00",
      holidayDates: [],
    });

    // 2026-12-19T02:00:00+05:00 === 2026-12-18T21:00:00Z (Friday off-peak in UTC)
    const rolledOutOfWeekend = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 0,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-19T02:00:00+05:00",
      holidayDates: [],
    });

    expect(rolledIntoPeak.appliedPricingPeriod).toBe("peak");
    expect(rolledIntoPeak.inputCost).toBeCloseTo(0.3, 10);
    expect(rolledOutOfWeekend.appliedPricingPeriod).toBe("off_peak");
    expect(rolledOutOfWeekend.inputCost).toBeCloseTo(0.15, 10);
  });

  it("excludes peak pricing on matching holiday dates", () => {
    const result = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-10-01T02:30:00Z", // Thursday in peak hours
      holidayDates: ["2026-10-01", "2026-10-02"],
    });

    expect(result.appliedPricingPeriod).toBe("off_peak");
    expect(result.holidayStatus).toBe("holiday");
    expect(result.isTimeDependentApplied).toBe(true);
    expect(result.totalCost).toBeCloseTo(0.75, 10);
  });

  it("reports unknown holiday status and avoids applying peak rates when holiday data is missing", () => {
    const inPeakWithUnknownHoliday = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 500_000,
      standardRates: { inputPricePerMillion: 0.25, outputPricePerMillion: 1.0 },
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-16T02:30:00Z",
    });

    expect(inPeakWithUnknownHoliday.holidayStatus).toBe("unknown");
    expect(inPeakWithUnknownHoliday.appliedPricingPeriod).toBe("standard");
    expect(inPeakWithUnknownHoliday.isTimeDependentApplied).toBe(false);
    expect(inPeakWithUnknownHoliday.appliedRates).toEqual({
      inputPricePerMillion: 0.25,
      outputPricePerMillion: 1.0,
    });
    expect(inPeakWithUnknownHoliday.reason).toMatch(/holiday/i);

    // Outside peak windows, off-peak rates still apply even when holiday status is unknown
    const offPeakWithUnknownHoliday = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 0,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-16T15:00:00Z",
    });

    expect(offPeakWithUnknownHoliday.holidayStatus).toBe("unknown");
    expect(offPeakWithUnknownHoliday.appliedPricingPeriod).toBe("off_peak");
    expect(offPeakWithUnknownHoliday.isTimeDependentApplied).toBe(true);
  });

  it("falls back to standard rates when off-peak pricing is missing", () => {
    const scheduleWithoutOffPeak: TimeDependentScheduleConfig = {
      ...deepSeekLikeSchedule,
      offPeakRates: undefined,
    };

    const result = calculateTimeDependentCost({
      inputTokens: 1_000_000,
      outputTokens: 500_000,
      standardRates,
      schedule: scheduleWithoutOffPeak,
      requestTimestamp: "2026-12-16T15:00:00Z",
      holidayDates: [],
    });

    expect(result.appliedPricingPeriod).toBe("standard");
    expect(result.isTimeDependentApplied).toBe(false);
    expect(result.appliedRates).toEqual(standardRates);
    expect(result.totalCost).toBeCloseTo(0.9, 10);
  });

  it("handles zero-token calculations cleanly", () => {
    const result = calculateTimeDependentCost({
      inputTokens: 0,
      outputTokens: 0,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-16T02:30:00Z",
      holidayDates: [],
    });

    expect(result.appliedPricingPeriod).toBe("peak");
    expect(result.inputCost).toBe(0);
    expect(result.outputCost).toBe(0);
    expect(result.totalCost).toBe(0);
  });

  it("preserves full sub-cent precision without rounding", () => {
    const result = calculateTimeDependentCost({
      inputTokens: 1_234,
      outputTokens: 567,
      standardRates,
      schedule: deepSeekLikeSchedule,
      requestTimestamp: "2026-12-16T12:00:00Z", // off-peak
      holidayDates: [],
    });

    expect(result.inputCost).toBeCloseTo(0.0001851, 12);
    expect(result.outputCost).toBeCloseTo(0.0003402, 12);
    expect(result.totalCost).toBeCloseTo(0.0005253, 12);
  });

  it.each([
    "not-a-timestamp",
    "2026-12-16T02:00:00", // missing timezone
    "2026-02-30T02:00:00Z", // impossible date
    "2026-12-16 02:00:00Z",
  ])("rejects invalid requestTimestamp: %s", (badTimestamp) => {
    expect(() =>
      calculateTimeDependentCost({
        inputTokens: 1_000,
        outputTokens: 500,
        standardRates,
        schedule: deepSeekLikeSchedule,
        requestTimestamp: badTimestamp,
        holidayDates: [],
      })
    ).toThrow(RangeError);
  });

  it.each(["2026-02-30", "16-12-2026", "2026/12/16", "invalid"])(
    "rejects invalid holidayDates entry: %s",
    (badDate) => {
      expect(() =>
        calculateTimeDependentCost({
          inputTokens: 1_000,
          outputTokens: 500,
          standardRates,
          schedule: deepSeekLikeSchedule,
          requestTimestamp: "2026-12-16T02:00:00Z",
          holidayDates: [badDate],
        })
      ).toThrow(RangeError);
    }
  );

  it("rejects invalid token counts, prices, and malformed schedules", () => {
    expect(() =>
      calculateTimeDependentCost({
        inputTokens: -1,
        outputTokens: 100,
        standardRates,
        schedule: deepSeekLikeSchedule,
        requestTimestamp: "2026-12-16T02:00:00Z",
        holidayDates: [],
      })
    ).toThrow(RangeError);

    expect(() =>
      calculateTimeDependentCost({
        inputTokens: 100,
        outputTokens: 100,
        standardRates: { inputPricePerMillion: -0.1, outputPricePerMillion: 1 },
        requestTimestamp: "2026-12-16T02:00:00Z",
      })
    ).toThrow(RangeError);

    // Contradictory holiday policy
    expect(() =>
      calculateTimeDependentCost({
        inputTokens: 100,
        outputTokens: 100,
        standardRates,
        schedule: {
          ...deepSeekLikeSchedule,
          holidayExclusionPolicy: {
            calendar: "none",
            excludePeakOnHolidays: true,
          },
        },
        requestTimestamp: "2026-12-16T02:00:00Z",
      })
    ).toThrow(RangeError);

    // Overlapping peak windows
    expect(() =>
      calculateTimeDependentCost({
        inputTokens: 100,
        outputTokens: 100,
        standardRates,
        schedule: {
          ...deepSeekLikeSchedule,
          peakPeriods: [
            { daysOfWeek: ["monday"], startTime: "01:00", endTime: "05:00" },
            { daysOfWeek: ["monday"], startTime: "04:00", endTime: "08:00" },
          ],
        },
        requestTimestamp: "2026-12-16T02:00:00Z",
        holidayDates: [],
      })
    ).toThrow(RangeError);
  });
});
