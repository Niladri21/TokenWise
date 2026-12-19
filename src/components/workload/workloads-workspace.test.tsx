import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { WorkloadForm } from "@/components/workload/workload-form";
import { WorkloadSessionProvider } from "@/components/workload/workload-session-provider";
import { WorkloadsWorkspace } from "@/components/workload/workloads-workspace";
import {
  loadPersistedWorkloads,
  savePersistedWorkloads,
  WORKLOAD_SESSION_STORAGE_KEY,
} from "@/lib/workload-session/storage";

function fillLine(
  lineIndex: number,
  values: {
    provider?: string;
    modelId: string;
    requestsPerMonth: string;
    inputTokensPerRequest: string;
    outputTokensPerRequest: string;
    cacheablePrefixShare?: string;
    batchEligibleShare?: string;
  }
) {
  const container = screen.getByTestId(`workload-line-${lineIndex}`);
  if (values.provider) {
    fireEvent.change(within(container).getByLabelText("Provider"), {
      target: { value: values.provider },
    });
  }
  fireEvent.change(within(container).getByLabelText("Model ID"), {
    target: { value: values.modelId },
  });
  fireEvent.change(within(container).getByLabelText("Requests / Month"), {
    target: { value: values.requestsPerMonth },
  });
  fireEvent.change(within(container).getByLabelText("Input Tokens / Request"), {
    target: { value: values.inputTokensPerRequest },
  });
  fireEvent.change(
    within(container).getByLabelText("Output Tokens / Request"),
    {
      target: { value: values.outputTokensPerRequest },
    }
  );
  if (values.cacheablePrefixShare !== undefined) {
    fireEvent.change(
      within(container).getByLabelText("Cacheable Prefix Share (0–100%)"),
      { target: { value: values.cacheablePrefixShare } }
    );
  }
  if (values.batchEligibleShare !== undefined) {
    fireEvent.change(
      within(container).getByLabelText("Batch Eligible Share (0–100%)"),
      { target: { value: values.batchEligibleShare } }
    );
  }
}

function renderWorkspace() {
  return render(
    <ThemeProvider>
      <WorkloadSessionProvider>
        <WorkloadsWorkspace />
      </WorkloadSessionProvider>
    </ThemeProvider>
  );
}

describe("WorkloadsWorkspace (shared session integration)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("renders an honest empty state before any workload is submitted", () => {
    renderWorkspace();

    expect(
      screen.getByRole("heading", { name: /no workload analyzed yet/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("summary-known-monthly-spend")
    ).not.toBeInTheDocument();
  });

  it("hydrates persisted validated workloads into the form and analysis after reload", () => {
    savePersistedWorkloads([
      {
        id: "persisted-1",
        provider: "openai",
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 1_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 500,
        taskType: "chat",
        qualityRequirement: "good_enough",
        cacheablePrefixShare: 0,
        batchEligibleShare: 0,
      },
    ]);

    renderWorkspace();

    expect(screen.getByLabelText("Model ID")).toHaveValue("gpt-6.2-sol");
    expect(screen.getByLabelText("Requests / Month")).toHaveValue(1000);
    expect(screen.getByTestId("summary-known-monthly-spend")).toHaveTextContent(
      "$7.00"
    );
    expect(
      screen.queryByText(
        /workload inputs have changed since the last calculation/i
      )
    ).not.toBeInTheDocument();
  });

  it("does not overwrite a draft the user has already started editing when initialLines arrive", () => {
    const { rerender } = render(<WorkloadForm initialLines={undefined} />);

    fireEvent.change(screen.getByLabelText("Model ID"), {
      target: { value: "my-in-progress-draft" },
    });

    rerender(
      <WorkloadForm
        initialLines={[
          {
            id: "persisted-late",
            provider: "openai",
            modelId: "gpt-6.2-sol",
            requestsPerMonth: 1_000,
            inputTokensPerRequest: 1_000,
            outputTokensPerRequest: 500,
            taskType: "chat",
            qualityRequirement: "good_enough",
            cacheablePrefixShare: 0,
            batchEligibleShare: 0,
          },
        ]}
      />
    );

    expect(screen.getByLabelText("Model ID")).toHaveValue(
      "my-in-progress-draft"
    );
  });

  it("calculates spend, marks stale on edit, preserves previous valid analysis on invalid submit, and recalculates on valid submit", () => {
    renderWorkspace();

    // Valid submit -> $7.00
    fillLine(0, {
      provider: "openai",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: "1000",
      inputTokensPerRequest: "1000",
      outputTokensPerRequest: "500",
    });
    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));

    expect(screen.getByTestId("summary-known-monthly-spend")).toHaveTextContent(
      "$7.00"
    );
    expect(loadPersistedWorkloads().validatedLines).toHaveLength(1);

    // Invalid edit + submit -> shows validation error, marks stale, preserves $7.00 analysis
    fillLine(0, {
      modelId: "gpt-6.2-sol",
      requestsPerMonth: "-10",
      inputTokensPerRequest: "1000",
      outputTokensPerRequest: "500",
    });
    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));

    expect(
      screen.getByText("Requests per month must be non-negative")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/workload inputs have changed since the last calculation/i)
    ).toBeInTheDocument();
    expect(screen.getByTestId("summary-known-monthly-spend")).toHaveTextContent(
      "$7.00"
    );

    // Valid resubmit -> $14.00 and clears stale notice
    fillLine(0, {
      modelId: "gpt-6.2-sol",
      requestsPerMonth: "2000",
      inputTokensPerRequest: "1000",
      outputTokensPerRequest: "500",
    });
    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));
    expect(screen.getByTestId("summary-known-monthly-spend")).toHaveTextContent(
      "$14.00"
    );
    expect(
      screen.queryByText(
        /workload inputs have changed since the last calculation/i
      )
    ).not.toBeInTheDocument();
  });

  it("retains the shared session across simulated navigation away and back, and clears both memory and storage", () => {
    function NavigableHost({ showWorkloads }: { showWorkloads: boolean }) {
      return (
        <WorkloadSessionProvider>
          {showWorkloads ? <WorkloadsWorkspace /> : <div>Other route</div>}
        </WorkloadSessionProvider>
      );
    }

    const { rerender } = render(<NavigableHost showWorkloads={true} />);

    fillLine(0, {
      provider: "openai",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: "1000",
      inputTokensPerRequest: "1000",
      outputTokensPerRequest: "500",
    });
    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));
    expect(screen.getByTestId("summary-known-monthly-spend")).toHaveTextContent(
      "$7.00"
    );

    // Navigate away (unmount WorkloadsWorkspace while WorkloadSessionProvider stays mounted)
    rerender(<NavigableHost showWorkloads={false} />);
    expect(screen.getByText("Other route")).toBeInTheDocument();

    // Navigate back
    rerender(<NavigableHost showWorkloads={true} />);
    expect(screen.getByLabelText("Model ID")).toHaveValue("gpt-6.2-sol");
    expect(screen.getByTestId("summary-known-monthly-spend")).toHaveTextContent(
      "$7.00"
    );

    // Clear saved workloads resets both in-memory state and localStorage
    fireEvent.click(
      screen.getByRole("button", { name: /clear saved workloads/i })
    );
    expect(
      screen.getByRole("heading", { name: /no workload analyzed yet/i })
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Model ID")).toHaveValue("");
    expect(window.localStorage.getItem(WORKLOAD_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("handles multiple workload lines including partial results, DeepSeek warnings, calculation errors, and sub-cent precision", () => {
    renderWorkspace();

    // Line 1: DeepSeek V4 Pro -> $3.30 + warning
    fillLine(0, {
      provider: "deepseek",
      modelId: "deepseek-v4-pro",
      requestsPerMonth: "1000",
      inputTokensPerRequest: "1000",
      outputTokensPerRequest: "500",
    });

    // Line 2: Unpriced model
    fireEvent.click(
      screen.getByRole("button", { name: /\+ add workload line/i })
    );
    fillLine(1, {
      provider: "openai",
      modelId: "gpt-99-unknown",
      requestsPerMonth: "500",
      inputTokensPerRequest: "1000",
      outputTokensPerRequest: "200",
    });

    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));

    expect(screen.getByText("Partial results")).toBeInTheDocument();
    expect(
      screen.getByText(/\[time_dependent_traffic_share_missing\]/i)
    ).toBeInTheDocument();
    expect(screen.getByTestId("summary-workload-coverage")).toHaveTextContent(
      "1 / 2"
    );
    expect(screen.getByText("Unpriced model")).toBeInTheDocument();
  });

  it("preserves sub-cent precision for small costs instead of rounding to $0.00", () => {
    renderWorkspace();

    fillLine(0, {
      provider: "openai",
      modelId: "gpt-6-luna",
      requestsPerMonth: "10",
      inputTokensPerRequest: "100",
      outputTokensPerRequest: "100",
    });

    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));

    expect(screen.getByTestId("summary-known-monthly-spend")).toHaveTextContent(
      "$0.0006"
    );
    expect(screen.getByTestId("analysis-line-cost-0")).toHaveTextContent(
      "$0.0006"
    );
  });
});
