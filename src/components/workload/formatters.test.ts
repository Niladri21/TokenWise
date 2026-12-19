import { describe, expect, it } from "vitest";
import {
  formatProviderLabel,
  formatSavingsPercent,
  formatSignedUsd,
  formatTokenCount,
  formatUsd,
} from "@/components/workload/formatters";

describe("workload formatters", () => {
  it("formats standard, zero, and sub-cent USD amounts without rounding small values to $0.00", () => {
    expect(formatUsd(0)).toBe("$0.00");
    expect(formatUsd(7)).toBe("$7.00");
    expect(formatUsd(1234.567)).toBe("$1,234.57");
    expect(formatUsd(0.0045)).toBe("$0.0045");
    expect(formatUsd(0.000125)).toBe("$0.000125");
    expect(formatUsd(0.000025)).toBe("$0.000025");
    expect(formatUsd(1e-10)).toBe("< $0.00000001");
    expect(formatUsd(Number.NaN)).toBe("—");
    expect(formatUsd(-1)).toBe("—");
  });

  it("formats signed USD deltas and savings percentages honestly", () => {
    expect(formatSignedUsd(0)).toBe("$0.00");
    expect(formatSignedUsd(-0)).toBe("$0.00");
    expect(formatSignedUsd(1e-14)).toBe("$0.00");
    expect(formatSignedUsd(21)).toBe("+$21.00");
    expect(formatSignedUsd(-3.325)).toBe("-$3.33");
    expect(formatSignedUsd(-0.0006)).toBe("-$0.0006");
    expect(formatSignedUsd(Number.NaN)).toBe("—");

    expect(formatSavingsPercent(null)).toBe("—");
    expect(formatSavingsPercent(Number.NaN)).toBe("—");
    expect(formatSavingsPercent(0)).toBe("0.0%");
    expect(formatSavingsPercent(75)).toBe("75.0% saved");
    expect(formatSavingsPercent(-950)).toBe("+950.0% cost");
  });

  it("formats token counts and provider labels cleanly", () => {
    expect(formatTokenCount(1_500_000)).toBe("1,500,000");
    expect(formatTokenCount(0)).toBe("0");
    expect(formatProviderLabel("openai")).toBe("OpenAI");
    expect(formatProviderLabel("hosted_open_weight")).toBe(
      "Hosted Open-Weight"
    );
  });
});
