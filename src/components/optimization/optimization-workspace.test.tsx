import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { OptimizationWorkspace } from "@/components/optimization/optimization-workspace";
import { ThemeProvider } from "@/components/theme/theme-provider";
import {
  useWorkloadSession,
  WorkloadSessionProvider,
} from "@/components/workload/workload-session-provider";
import type { ValidatedWorkloadLine } from "@/lib/schemas/workload.schema";
import { savePersistedWorkloads } from "@/lib/workload-session/storage";

function makeLine(
  overrides: Partial<ValidatedWorkloadLine> = {}
): ValidatedWorkloadLine {
  return {
    id: "line-1",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 1_000,
    inputTokensPerRequest: 1_000,
    outputTokensPerRequest: 500,
    taskType: "chat",
    qualityRequirement: "cheapest_that_works",
    cacheablePrefixShare: 0,
    batchEligibleShare: 0,
    ...overrides,
  };
}

function renderWithSession(lines?: ValidatedWorkloadLine[]) {
  if (lines) {
    savePersistedWorkloads(lines);
  }
  return render(
    <ThemeProvider>
      <WorkloadSessionProvider>
        <OptimizationWorkspace />
      </WorkloadSessionProvider>
    </ThemeProvider>
  );
}

describe("OptimizationWorkspace", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("renders a neutral loading state during SSR before hydration", () => {
    savePersistedWorkloads([makeLine()]);
    const html = renderToString(
      <WorkloadSessionProvider>
        <OptimizationWorkspace />
      </WorkloadSessionProvider>
    );
    expect(html).toContain("Loading saved workload session");
  });

  it("shows stale-session warning when workload drafts were modified", () => {
    savePersistedWorkloads([makeLine()]);

    function DirtyTrigger() {
      const { markDraftDirty } = useWorkloadSession();
      return (
        <button type="button" onClick={markDraftDirty}>
          Trigger Dirty
        </button>
      );
    }

    render(
      <WorkloadSessionProvider>
        <DirtyTrigger />
        <OptimizationWorkspace />
      </WorkloadSessionProvider>
    );

    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Trigger Dirty" }));
    });

    expect(
      screen.getByText(/workload drafts were modified since the last validation/i)
    ).toBeInTheDocument();
  });

  it("supports model downgrade, committed-capacity toggle applied once post-model, and reset scenario", () => {
    // Baseline: gpt-6.3-astra -> $28.00/mo
    // Downgrade to gpt-6.2-sol -> $7.00/mo (downgrade savings = $21.00)
    // Meterline 20% on $7.00 -> $1.40 discount -> $5.60 final (total savings = $22.40 = 80.0%)
    renderWithSession([makeLine()]);

    expect(screen.getByTestId("opt-baseline-spend")).toHaveTextContent("$28.00");
    expect(screen.getByTestId("opt-final-spend")).toHaveTextContent("$28.00");

    // Select Model downgrade -> defaults to cheapest eligible (gpt-6-luna $0.35), then switch to gpt-6.2-sol ($7.00)
    fireEvent.click(screen.getByLabelText("Model downgrade"));
    fireEvent.change(screen.getByLabelText(/target model/i), {
      target: { value: "gpt-6.2-sol" },
    });

    expect(screen.getByTestId("opt-final-spend")).toHaveTextContent("$7.00");
    expect(screen.getByTestId("lever-downgrade-savings")).toHaveTextContent(
      "+$21.00"
    );

    // Enable Meterline 20% committed capacity -> applies ONCE to $7.00 ($1.40, NOT $5.60)
    const capacityToggle = screen.getByLabelText(
      /meterline committed capacity — flat 20% assignment assumption/i
    );
    fireEvent.click(capacityToggle);

    expect(screen.getByTestId("lever-capacity-savings")).toHaveTextContent(
      "+$1.40"
    );
    expect(screen.getByTestId("opt-final-spend")).toHaveTextContent("$5.60");
    expect(screen.getByTestId("opt-monthly-savings")).toHaveTextContent(
      "+$22.40"
    );
    expect(screen.getByTestId("opt-savings-percent")).toHaveTextContent(
      "80.0% saved"
    );

    // Reset scenario returns cleanly to baseline ($28.00)
    fireEvent.click(screen.getByRole("button", { name: /reset scenario/i }));
    expect(screen.getByTestId("opt-final-spend")).toHaveTextContent("$28.00");
    expect(capacityToggle).not.toBeChecked();
  });

  it("supports model routing at 0%, 50%, and 100% with accurate request split", () => {
    renderWithSession([makeLine()]);

    fireEvent.click(screen.getByLabelText("Model routing"));
    fireEvent.change(screen.getByLabelText(/secondary model/i), {
      target: { value: "gpt-6.2-sol" },
    });

    const shareInput = screen.getByLabelText(/routed share/i);

    // 50% default: 500 primary ($14) + 500 secondary ($3.50) = $17.50
    expect(screen.getByTestId("opt-final-spend")).toHaveTextContent("$17.50");
    expect(screen.getAllByText(/500 reqs/i)).toHaveLength(2);

    // 0%: 1,000 primary ($28) + 0 secondary ($0) = $28.00
    fireEvent.change(shareInput, { target: { value: "0" } });
    expect(screen.getByTestId("opt-final-spend")).toHaveTextContent("$28.00");

    // 100%: 0 primary ($0) + 1,000 secondary ($7) = $7.00
    fireEvent.change(shareInput, { target: { value: "100" } });
    expect(screen.getByTestId("opt-final-spend")).toHaveTextContent("$7.00");
  });

  it("displays negative savings / cost increases honestly when routing to a more expensive model", () => {
    // Baseline: gpt-6-luna ($0.35) -> routing 50% to gpt-6.2-sol ($3.675 -> -$3.325 savings = +950.0% cost)
    renderWithSession([makeLine({ modelId: "gpt-6-luna" })]);

    fireEvent.click(screen.getByLabelText("Model routing"));
    fireEvent.change(screen.getByLabelText(/secondary model/i), {
      target: { value: "gpt-6.2-sol" },
    });

    expect(screen.getByText("Monthly Cost Increase")).toBeInTheDocument();
    expect(screen.getByTestId("opt-monthly-savings")).toHaveTextContent(
      "-$3.33"
    );
    expect(screen.getByTestId("opt-savings-percent")).toHaveTextContent(
      "+950.0% cost"
    );
  });

  it("handles partial results, zero-spend baselines, and no-eligible-candidate exclusion reasons", () => {
    renderWithSession([
      makeLine({
        id: "l-frontier",
        qualityRequirement: "frontier",
        requestsPerMonth: 0,
      }),
      makeLine({
        id: "l-unpriced",
        modelId: "gpt-99-unknown",
      }),
    ]);

    expect(screen.getByText("Partial results")).toBeInTheDocument();
    expect(screen.getByTestId("opt-savings-percent")).toHaveTextContent("—");

    const line0 = screen.getByTestId("opt-line-0");
    expect(
      within(line0).getByText(/no eligible same-provider alternatives/i)
    ).toBeInTheDocument();
    expect(within(line0).getByLabelText("Model downgrade")).toBeDisabled();
    expect(within(line0).getByLabelText("Model routing")).toBeDisabled();

    const line1 = screen.getByTestId("opt-line-1");
    expect(within(line1).getByText("Unpriced model")).toBeInTheDocument();
  });
});
