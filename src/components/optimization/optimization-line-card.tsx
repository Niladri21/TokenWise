import { Badge, Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  formatProviderLabel,
  formatSignedUsd,
  formatTokenCount,
  formatUsd,
} from "@/components/workload/formatters";
import type {
  ComposedWorkloadLineResult,
  WorkloadLineOptimizationStrategy,
} from "@/lib/optimization/compose-optimization";
import type { ModelDowngradeEvaluation } from "@/lib/optimization/model-downgrade";

const controlClass =
  "w-full rounded-lg border border-border-default bg-elevated/90 px-3 py-2 text-sm text-foreground transition-colors hover:border-border-accent focus:outline-none focus:ring-2 focus:ring-accent-blue/60";

export interface OptimizationLineCardProps {
  lineIndex: number;
  composedLine: ComposedWorkloadLineResult;
  downgradeEvaluation: ModelDowngradeEvaluation | null;
  strategy: WorkloadLineOptimizationStrategy;
  onStrategyChange: (
    lineId: string,
    next: WorkloadLineOptimizationStrategy
  ) => void;
}

export function OptimizationLineCard({
  lineIndex,
  composedLine,
  downgradeEvaluation,
  strategy,
  onStrategyChange,
}: OptimizationLineCardProps) {
  const lineLabel = `LINE ${String(lineIndex + 1).padStart(2, "0")}`;
  const providerLabel = formatProviderLabel(composedLine.provider);

  if (composedLine.appliedStrategyType === "excluded") {
    return (
      <Card
        data-testid={`opt-line-${lineIndex}`}
        className="border-accent-amber/35"
      >
        <CardHeader className="flex-wrap">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-accent-violet">
                {lineLabel}
              </span>
              <span className="text-xs text-muted">{providerLabel}</span>
            </div>
            <h3 className="break-all font-mono text-sm font-semibold text-foreground">
              {composedLine.modelId}
            </h3>
          </div>
          <Badge tone="amber">
            {composedLine.baselineStatus === "unpriced_model"
              ? "Unpriced model"
              : "Calculation error"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-1.5">
          <p className="text-sm text-secondary">
            {composedLine.assumptions[0] ??
              "This workload could not be priced in the baseline analysis."}
          </p>
          <p className="text-xs text-muted">
            Optimization controls are disabled until this workload has a valid
            priced baseline.
          </p>
        </CardContent>
      </Card>
    );
  }

  const eligibleAlternatives =
    downgradeEvaluation?.status === "evaluated"
      ? downgradeEvaluation.alternatives
      : [];
  const sameProviderExclusions =
    downgradeEvaluation?.status === "evaluated"
      ? downgradeEvaluation.excludedCandidates.filter(
          (candidate) =>
            candidate.provider === composedLine.provider &&
            !candidate.reasonCodes.includes("current_model")
        )
      : [];
  const hasAlternatives = eligibleAlternatives.length > 0;
  const defaultAlternativeId = eligibleAlternatives[0]?.model.id ?? "";

  function handleSelectStrategyType(
    nextType: WorkloadLineOptimizationStrategy["type"]
  ) {
    if (nextType === "keep_baseline") {
      onStrategyChange(composedLine.lineId, { type: "keep_baseline" });
      return;
    }

    if (!hasAlternatives) {
      return;
    }

    if (nextType === "model_downgrade") {
      const currentTarget =
        strategy.type === "model_downgrade"
          ? strategy.targetModelId
          : strategy.type === "model_routing"
            ? strategy.secondaryModelId
            : defaultAlternativeId;

      onStrategyChange(composedLine.lineId, {
        type: "model_downgrade",
        targetModelId: currentTarget || defaultAlternativeId,
      });
      return;
    }

    const currentSecondary =
      strategy.type === "model_routing"
        ? strategy.secondaryModelId
        : strategy.type === "model_downgrade"
          ? strategy.targetModelId
          : defaultAlternativeId;
    const currentShare =
      strategy.type === "model_routing" ? strategy.routedSharePercent : 50;

    onStrategyChange(composedLine.lineId, {
      type: "model_routing",
      secondaryModelId: currentSecondary || defaultAlternativeId,
      routedSharePercent: currentShare,
    });
  }

  const isNegativeSavings = composedLine.modelLeverMonthlySavings < 0;

  return (
    <Card data-testid={`opt-line-${lineIndex}`}>
      <CardHeader className="flex-wrap border-b border-border-subtle pb-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-accent-violet">
              {lineLabel}
            </span>
            <span className="text-xs text-muted">{providerLabel}</span>
            <Badge
              tone={
                composedLine.appliedStrategyType === "keep_baseline"
                  ? "neutral"
                  : composedLine.appliedStrategyType === "model_downgrade"
                    ? "mint"
                    : "blue"
              }
            >
              {composedLine.appliedStrategyType === "keep_baseline"
                ? "Keep baseline"
                : composedLine.appliedStrategyType === "model_downgrade"
                  ? "Model downgrade"
                  : "Model routing"}
            </Badge>
          </div>
          <h3 className="break-all font-mono text-sm font-semibold text-foreground">
            {composedLine.modelId}
          </h3>
        </div>

        <div className="text-left sm:text-right">
          <p className="text-xs text-muted">
            Baseline:{" "}
            <span className="font-mono text-secondary tabular-nums">
              {formatUsd(composedLine.baselineKnownMonthlyCost ?? 0)}
            </span>
          </p>
          <p
            data-testid={`opt-line-final-${lineIndex}`}
            className="font-mono text-lg font-semibold text-foreground tabular-nums"
          >
            {formatUsd(composedLine.finalKnownMonthlyCost ?? 0)}
            <span className="ml-1 text-xs font-normal text-muted">/ mo</span>
          </p>
          <p
            data-testid={`opt-line-delta-${lineIndex}`}
            className={`font-mono text-xs tabular-nums ${
              isNegativeSavings
                ? "text-rose-600 dark:text-rose-400"
                : composedLine.modelLeverMonthlySavings > 0
                  ? "text-[#167d68] dark:text-[#6ee7cf]"
                  : "text-muted"
            }`}
          >
            Model lever: {formatSignedUsd(composedLine.modelLeverMonthlySavings)}
          </p>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {/* Mutually exclusive strategy selector */}
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-secondary">
            Optimization strategy (mutually exclusive)
          </legend>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {(
              [
                { value: "keep_baseline", label: "Keep current model" },
                { value: "model_downgrade", label: "Model downgrade" },
                { value: "model_routing", label: "Model routing" },
              ] as const
            ).map((option) => {
              const isSelected = strategy.type === option.value;
              const isDisabled =
                option.value !== "keep_baseline" && !hasAlternatives;
              const radioId = `opt-strategy-${composedLine.lineId}-${option.value}`;

              return (
                <label
                  key={option.value}
                  htmlFor={radioId}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                    isSelected
                      ? "border-accent-violet bg-[var(--tw-accent-violet-soft)] text-foreground"
                      : "border-border-subtle bg-elevated/50 text-secondary hover:border-border-default"
                  } ${isDisabled ? "cursor-not-allowed opacity-50" : ""}`}
                >
                  <input
                    id={radioId}
                    type="radio"
                    name={`opt-strategy-${composedLine.lineId}`}
                    value={option.value}
                    checked={isSelected}
                    disabled={isDisabled}
                    onChange={() => handleSelectStrategyType(option.value)}
                    className="h-3.5 w-3.5 accent-accent-violet"
                  />
                  <span>{option.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Downgrade target selector */}
        {strategy.type === "model_downgrade" && hasAlternatives && (
          <div className="space-y-1.5">
            <label
              htmlFor={`opt-downgrade-target-${composedLine.lineId}`}
              className="block text-xs font-medium text-secondary"
            >
              Target model (same provider)
            </label>
            <select
              id={`opt-downgrade-target-${composedLine.lineId}`}
              value={strategy.targetModelId}
              onChange={(event) =>
                onStrategyChange(composedLine.lineId, {
                  type: "model_downgrade",
                  targetModelId: event.target.value,
                })
              }
              className={controlClass}
            >
              {eligibleAlternatives.map((candidate) => (
                <option key={candidate.model.id} value={candidate.model.id}>
                  {candidate.model.displayName} ({candidate.model.id}) —{" "}
                  {formatUsd(candidate.candidateKnownMonthlyCost)}/mo (
                  {formatSignedUsd(candidate.monthlySavings)})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Routing controls */}
        {strategy.type === "model_routing" && hasAlternatives && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor={`opt-routing-target-${composedLine.lineId}`}
                className="block text-xs font-medium text-secondary"
              >
                Secondary model (same provider)
              </label>
              <select
                id={`opt-routing-target-${composedLine.lineId}`}
                value={strategy.secondaryModelId}
                onChange={(event) =>
                  onStrategyChange(composedLine.lineId, {
                    type: "model_routing",
                    secondaryModelId: event.target.value,
                    routedSharePercent: strategy.routedSharePercent,
                  })
                }
                className={controlClass}
              >
                {eligibleAlternatives.map((candidate) => (
                  <option key={candidate.model.id} value={candidate.model.id}>
                    {candidate.model.displayName} ({candidate.model.id}) —{" "}
                    {formatUsd(candidate.candidateKnownMonthlyCost)}/mo at 100%
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor={`opt-routing-share-${composedLine.lineId}`}
                className="block text-xs font-medium text-secondary"
              >
                Routed share (0–100%)
              </label>
              <input
                id={`opt-routing-share-${composedLine.lineId}`}
                type="number"
                min={0}
                max={100}
                step="any"
                value={strategy.routedSharePercent}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  const safePercent = Number.isFinite(parsed)
                    ? Math.min(100, Math.max(0, parsed))
                    : 0;
                  onStrategyChange(composedLine.lineId, {
                    type: "model_routing",
                    secondaryModelId: strategy.secondaryModelId,
                    routedSharePercent: safePercent,
                  });
                }}
                className={`${controlClass} font-mono tabular-nums`}
              />
            </div>
          </div>
        )}

        {/* Routing split breakdown */}
        {composedLine.routingDetails && (
          <div className="rounded-xl border border-accent-blue/30 bg-[var(--tw-accent-blue-soft)] px-3.5 py-2.5 text-xs">
            <p className="font-semibold text-[#2563c9] dark:text-[#93c1fd]">
              {composedLine.routingDetails.scenarioLabel}
            </p>
            <p className="mt-1 text-foreground">
              Primary ({composedLine.routingDetails.primaryModel.id}):{" "}
              <span className="font-mono tabular-nums">
                {formatTokenCount(composedLine.routingDetails.primaryRequests)}{" "}
                reqs
              </span>{" "}
              (
              {formatUsd(composedLine.routingDetails.primaryKnownMonthlyCost)}) ·
              Secondary ({composedLine.routingDetails.secondaryModel.id}):{" "}
              <span className="font-mono tabular-nums">
                {formatTokenCount(
                  composedLine.routingDetails.secondaryRequests
                )}{" "}
                reqs
              </span>{" "}
              (
              {formatUsd(composedLine.routingDetails.secondaryKnownMonthlyCost)}
              )
            </p>
          </div>
        )}

        {/* No eligible candidates explanation */}
        {!hasAlternatives && (
          <div className="rounded-xl border border-border-subtle bg-elevated/50 px-3.5 py-2.5 text-xs text-secondary">
            <p className="font-medium text-foreground">
              No eligible same-provider alternatives available for this workload.
            </p>
            {sameProviderExclusions.length > 0 && (
              <ul className="mt-1.5 space-y-1 text-muted">
                {sameProviderExclusions.map((excluded) => (
                  <li key={excluded.modelId}>
                    <span className="font-mono text-secondary">
                      {excluded.modelId}
                    </span>
                    : {excluded.reasons.join(" ")}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Fallback reason */}
        {composedLine.fallbackReason && (
          <div
            role="alert"
            className="rounded-xl border border-accent-amber/35 bg-[var(--tw-accent-amber-soft)] px-3.5 py-2.5 text-xs text-[#8a4b00] dark:text-[#fcd34d]"
          >
            <span className="font-semibold">Fallback to baseline:</span>{" "}
            {composedLine.fallbackReason}
          </div>
        )}

        {/* Per-line warnings */}
        {composedLine.warnings.length > 0 && (
          <div
            role="note"
            aria-label={`Warnings for ${lineLabel}`}
            className="space-y-1 rounded-xl border border-accent-amber/35 bg-[var(--tw-accent-amber-soft)] px-3.5 py-2.5 text-xs text-[#7c4300] dark:text-[#fde68a]"
          >
            {composedLine.warnings.map((warning) => (
              <p key={warning.code}>
                <span className="font-mono font-medium">[{warning.code}]</span>{" "}
                {warning.message}
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
