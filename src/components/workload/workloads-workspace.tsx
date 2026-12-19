"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { WorkloadCostBreakdown } from "@/components/workload/workload-cost-breakdown";
import { WorkloadCostSummary } from "@/components/workload/workload-cost-summary";
import { WorkloadForm } from "@/components/workload/workload-form";
import { useWorkloadSession } from "@/components/workload/workload-session-provider";
import type { ValidatedWorkloadLine } from "@/lib/schemas/workload.schema";

export function WorkloadsWorkspace() {
  const {
    isHydrated,
    validatedLines,
    analysis,
    aggregateError,
    hasUnappliedChanges,
    saveValidatedWorkloads,
    markDraftDirty,
    clearWorkloads,
  } = useWorkloadSession();

  const [formResetKey, setFormResetKey] = useState(0);

  function handleValidated(lines: ValidatedWorkloadLine[]) {
    saveValidatedWorkloads(lines);
  }

  function handleDraftChange() {
    if (
      validatedLines.length > 0 ||
      analysis !== null ||
      aggregateError !== null
    ) {
      markDraftDirty();
    }
  }

  function handleClearSession() {
    clearWorkloads();
    setFormResetKey((prev) => prev + 1);
  }

  const hasSavedSession =
    validatedLines.length > 0 || analysis !== null || aggregateError !== null;

  return (
    <div className="space-y-8">
      <section aria-label="Workload input form">
        <WorkloadForm
          key={formResetKey}
          initialLines={isHydrated ? validatedLines : undefined}
          isHydrating={!isHydrated}
          onValidated={handleValidated}
          onDraftChange={handleDraftChange}
        />
      </section>

      <section aria-label="Workload cost analysis results" className="space-y-6">
        {hasSavedSession && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={handleClearSession}
              className="text-xs text-secondary hover:text-foreground"
            >
              Clear saved workloads
            </Button>
          </div>
        )}

        {hasUnappliedChanges && (analysis !== null || aggregateError !== null) && (
          <div
            role="status"
            className="rounded-xl border border-accent-blue/35 bg-[var(--tw-accent-blue-soft)] px-4 py-3 text-sm text-[#1e4fa3] dark:text-[#93c1fd]"
          >
            Workload inputs have changed since the last calculation. Click{" "}
            <span className="font-semibold">Validate workload</span> to
            recalculate.
          </div>
        )}

        {aggregateError && (
          <Card className="border-rose-500/40">
            <CardContent className="pt-5">
              <p
                role="alert"
                className="text-sm font-medium text-rose-600 dark:text-rose-400"
              >
                {aggregateError}
              </p>
              <p className="mt-1 text-xs text-secondary">
                Adjust workload volumes to stay within safe numeric bounds and
                submit again.
              </p>
            </CardContent>
          </Card>
        )}

        {!analysis && !aggregateError && (
          <Card>
            <CardContent className="py-8 text-center">
              <h2 className="text-base font-semibold text-foreground">
                No workload analyzed yet
              </h2>
              <p className="mx-auto mt-1.5 max-w-lg text-sm text-secondary">
                Enter one or more workload configurations above and click{" "}
                <span className="font-medium text-foreground">
                  Validate workload
                </span>{" "}
                to calculate known monthly token spend using verified provider
                pricing.
              </p>
            </CardContent>
          </Card>
        )}

        {analysis && (
          <>
            <WorkloadCostSummary aggregate={analysis.aggregate} />
            <WorkloadCostBreakdown lines={analysis.lines} />
          </>
        )}
      </section>
    </div>
  );
}
