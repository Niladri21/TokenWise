import { Badge, Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  formatProviderLabel,
  formatTokenCount,
  formatUsd,
} from "@/components/workload/formatters";
import type { ModelCatalogEntry, ModelTier } from "@/types";

const TIER_META: Record<
  ModelTier,
  { label: string; tone: "violet" | "blue" | "mint" }
> = {
  flagship: { label: "Flagship", tone: "violet" },
  mid_tier: { label: "Mid-tier", tone: "blue" },
  budget: { label: "Budget", tone: "mint" },
};

const HOLIDAY_CALENDAR_LABELS: Record<string, string> = {
  none: "None",
  cn_public_holidays: "Chinese public holidays",
};

export interface ModelCatalogCardProps {
  model: ModelCatalogEntry;
}

export function ModelCatalogCard({ model }: ModelCatalogCardProps) {
  const { pricing } = model;
  const tierMeta = TIER_META[model.tier];
  const providerLabel = formatProviderLabel(model.provider);
  const hasBatchRates =
    pricing.batchInputPricePerMillion !== undefined &&
    pricing.batchOutputPricePerMillion !== undefined;
  const hasTimeDependent = pricing.timeDependentSchedule !== undefined;
  const hasLongContext = pricing.longContextPricing !== undefined;

  return (
    <Card
      data-testid={`model-card-${model.provider}-${model.id}`}
      className="flex h-full flex-col"
    >
      <CardHeader className="flex-wrap border-b border-border-subtle pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-secondary">
              {providerLabel}
            </span>
            <Badge tone={tierMeta.tone} className="whitespace-nowrap">
              {tierMeta.label}
            </Badge>
          </div>
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {model.displayName}
          </h2>
          <p className="break-all font-mono text-xs text-muted">{model.id}</p>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-[11px] uppercase tracking-wide text-muted">
            Context
          </p>
          <p className="font-mono text-xs font-semibold text-foreground tabular-nums">
            {formatTokenCount(model.contextWindow)}
          </p>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-between gap-4 pt-4">
        <div className="space-y-4">
          {/* Standard Pricing */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">
                {hasTimeDependent
                  ? "Conservative Peak Fallback"
                  : "Standard Pricing"}
              </p>
              <span className="text-[11px] text-muted">USD / 1M tokens</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-border-subtle bg-elevated/60 px-3 py-2">
                <p className="text-[11px] text-secondary">Input</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                  {formatUsd(pricing.inputPricePerMillion)}
                </p>
              </div>
              <div className="rounded-xl border border-border-subtle bg-elevated/60 px-3 py-2">
                <p className="text-[11px] text-secondary">Output</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-foreground tabular-nums">
                  {formatUsd(pricing.outputPricePerMillion)}
                </p>
              </div>
            </div>
          </div>

          {/* Optional Pricing (Caching & Batch) */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-border-subtle bg-elevated/40 px-3 py-2">
              <p className="text-[11px] text-secondary">Cached input</p>
              <p className="mt-0.5 font-mono text-xs font-medium text-foreground tabular-nums">
                {pricing.cachedInputPricePerMillion !== undefined ? (
                  formatUsd(pricing.cachedInputPricePerMillion)
                ) : (
                  <span className="font-sans text-muted">Not listed</span>
                )}
              </p>
            </div>

            <div className="rounded-xl border border-border-subtle bg-elevated/40 px-3 py-2">
              <p className="text-[11px] text-secondary">Batch (In / Out)</p>
              <p className="mt-0.5 font-mono text-xs font-medium text-foreground tabular-nums">
                {hasBatchRates ? (
                  `${formatUsd(pricing.batchInputPricePerMillion!)} / ${formatUsd(pricing.batchOutputPricePerMillion!)}`
                ) : (
                  <span className="font-sans text-muted">Not verified</span>
                )}
              </p>
            </div>
          </div>

          {/* Explicit Capability & Validity Badges */}
          <div className="flex flex-wrap gap-1.5">
            {pricing.batchStacksWithCaching === true && (
              <Badge tone="mint">Batch + cache stack</Badge>
            )}
            {pricing.batchStacksWithCaching === false && (
              <Badge tone="neutral">Batch + cache do not stack</Badge>
            )}
            {hasLongContext && (
              <Badge tone="violet">
                Long-context &gt;{" "}
                {formatTokenCount(
                  pricing.longContextPricing!.thresholdInputTokens
                )}
              </Badge>
            )}
            {hasTimeDependent && (
              <Badge tone="blue">Peak / Off-Peak UTC</Badge>
            )}
            {pricing.validUntil && (
              <Badge tone="amber">Valid until {pricing.validUntil}</Badge>
            )}
          </div>

          {/* Long-Context Details */}
          {pricing.longContextPricing && (
            <div className="rounded-xl border border-accent-violet/25 bg-[var(--tw-accent-violet-soft)] px-3 py-2.5 text-xs">
              <p className="font-semibold text-[#5b3fd6] dark:text-[#c7b8ff]">
                Long-context tier (&gt;{" "}
                {formatTokenCount(
                  pricing.longContextPricing.thresholdInputTokens
                )}{" "}
                input tokens)
              </p>
              <p className="mt-1 font-mono text-foreground tabular-nums">
                In {formatUsd(pricing.longContextPricing.rates.inputPricePerMillion)}{" "}
                · Out{" "}
                {formatUsd(pricing.longContextPricing.rates.outputPricePerMillion)}
                {pricing.longContextPricing.rates.cachedInputPricePerMillion !==
                  undefined &&
                  ` · Cached ${formatUsd(pricing.longContextPricing.rates.cachedInputPricePerMillion)}`}
              </p>
              {pricing.longContextPricing.batchInputPricePerMillion !==
                undefined &&
                pricing.longContextPricing.batchOutputPricePerMillion !==
                  undefined && (
                  <p className="mt-0.5 font-mono text-secondary tabular-nums">
                    Batch:{" "}
                    {formatUsd(
                      pricing.longContextPricing.batchInputPricePerMillion
                    )}{" "}
                    /{" "}
                    {formatUsd(
                      pricing.longContextPricing.batchOutputPricePerMillion
                    )}
                  </p>
                )}
            </div>
          )}

          {/* Time-Dependent Schedule Details (DeepSeek) */}
          {pricing.timeDependentSchedule && (
            <div className="rounded-xl border border-accent-blue/30 bg-[var(--tw-accent-blue-soft)] px-3 py-2.5 text-xs">
              <p className="font-semibold text-[#2563c9] dark:text-[#93c1fd]">
                Time-dependent pricing ({pricing.timeDependentSchedule.timezone})
              </p>
              <p className="mt-1 font-mono text-foreground tabular-nums">
                Off-peak:{" "}
                {formatUsd(
                  pricing.timeDependentSchedule.offPeakRates.inputPricePerMillion
                )}{" "}
                /{" "}
                {formatUsd(
                  pricing.timeDependentSchedule.offPeakRates
                    .outputPricePerMillion
                )}
                {pricing.timeDependentSchedule.offPeakRates
                  .cachedInputPricePerMillion !== undefined &&
                  ` (cached ${formatUsd(pricing.timeDependentSchedule.offPeakRates.cachedInputPricePerMillion)})`}
              </p>
              <p className="mt-0.5 font-mono text-secondary tabular-nums">
                Peak:{" "}
                {formatUsd(
                  pricing.timeDependentSchedule.peakRates.inputPricePerMillion
                )}{" "}
                /{" "}
                {formatUsd(
                  pricing.timeDependentSchedule.peakRates.outputPricePerMillion
                )}
                {pricing.timeDependentSchedule.peakRates
                  .cachedInputPricePerMillion !== undefined &&
                  ` (cached ${formatUsd(pricing.timeDependentSchedule.peakRates.cachedInputPricePerMillion)})`}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-secondary">
                Windows:{" "}
                {pricing.timeDependentSchedule.peakPeriods
                  .map((period) => `${period.startTime}–${period.endTime}`)
                  .join(", ")}{" "}
                UTC (Mon–Fri)
                {pricing.timeDependentSchedule.holidayExclusionPolicy
                  .excludePeakOnHolidays &&
                  ` · Excludes ${
                    HOLIDAY_CALENDAR_LABELS[
                      pricing.timeDependentSchedule.holidayExclusionPolicy
                        .calendar
                    ] ??
                    pricing.timeDependentSchedule.holidayExclusionPolicy
                      .calendar
                  }`}
              </p>
            </div>
          )}
        </div>

        {/* Provenance Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs text-muted">
          <span>Effective {pricing.effectiveDate}</span>
          <a
            href={pricing.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-accent-blue underline-offset-4 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue/60"
          >
            Official pricing ↗
          </a>
        </div>
      </CardContent>
    </Card>
  );
}
