import type { LLMProvider } from "@/types";

const STANDARD_USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const SUBCENT_USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 4,
  maximumFractionDigits: 6,
});

const MICRO_USD_FORMATTER = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 6,
  maximumFractionDigits: 8,
});

const TOKEN_FORMATTER = new Intl.NumberFormat("en-US");

const PROVIDER_LABELS: Record<LLMProvider, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google_gemini: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  hosted_open_weight: "Hosted Open-Weight",
};

/**
 * Formats a USD amount while preserving meaningful sub-cent precision so
 * non-zero small costs are never rounded down to `$0.00`.
 */
export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) {
    return "—";
  }
  if (amount === 0) {
    return "$0.00";
  }
  if (amount >= 0.01) {
    return STANDARD_USD_FORMATTER.format(amount);
  }
  if (amount >= 0.0001) {
    return SUBCENT_USD_FORMATTER.format(amount);
  }
  if (amount >= 0.00000001) {
    return MICRO_USD_FORMATTER.format(amount);
  }
  return "< $0.00000001";
}

export function formatTokenCount(count: number): string {
  if (!Number.isFinite(count) || count < 0) {
    return "—";
  }
  return TOKEN_FORMATTER.format(count);
}

export function formatProviderLabel(provider: LLMProvider): string {
  return PROVIDER_LABELS[provider];
}

/**
 * Formats a signed USD delta (positive = savings, negative = cost increase)
 * while preserving sub-cent precision and eliminating floating-point dust.
 * Does not alter `formatUsd()`'s non-negative spend contract.
 */
export function formatSignedUsd(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "—";
  }
  const normalized = Math.abs(amount) < 1e-12 ? 0 : amount;
  if (normalized === 0) {
    return "$0.00";
  }
  const formattedAbs = formatUsd(Math.abs(normalized));
  return normalized > 0 ? `+${formattedAbs}` : `-${formattedAbs}`;
}

/**
 * Formats a savings percentage honestly, distinguishing positive savings,
 * zero change, and negative savings (cost increases). Returns `"—"` when null.
 */
export function formatSavingsPercent(percent: number | null): string {
  if (percent === null || !Number.isFinite(percent)) {
    return "—";
  }
  const normalized = Math.abs(percent) < 1e-9 ? 0 : percent;
  if (normalized === 0) {
    return "0.0%";
  }
  if (normalized > 0) {
    return `${normalized.toFixed(1)}% saved`;
  }
  return `+${Math.abs(normalized).toFixed(1)}% cost`;
}
