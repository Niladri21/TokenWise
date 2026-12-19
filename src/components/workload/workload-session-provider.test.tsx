import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  useOptionalWorkloadSession,
  useWorkloadSession,
  WorkloadSessionProvider,
} from "@/components/workload/workload-session-provider";
import type { ValidatedWorkloadLine } from "@/lib/schemas/workload.schema";
import {
  loadPersistedWorkloads,
  savePersistedWorkloads,
  WORKLOAD_SESSION_STORAGE_KEY,
} from "@/lib/workload-session/storage";

function makeLine(
  overrides: Partial<ValidatedWorkloadLine> = {}
): ValidatedWorkloadLine {
  return {
    id: "line-1",
    provider: "openai",
    modelId: "gpt-6.2-sol",
    requestsPerMonth: 1_000,
    inputTokensPerRequest: 1_000,
    outputTokensPerRequest: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    cacheablePrefixShare: 0,
    batchEligibleShare: 0,
    ...overrides,
  };
}

function SessionInspector({
  lineToSave,
}: {
  lineToSave?: ValidatedWorkloadLine[];
}) {
  const session = useWorkloadSession();
  return (
    <div>
      <span data-testid="hydrated">{String(session.isHydrated)}</span>
      <span data-testid="line-count">{session.validatedLines.length}</span>
      <span data-testid="spend">
        {session.analysis
          ? String(session.analysis.aggregate.totalKnownMonthlySpend)
          : "none"}
      </span>
      <span data-testid="error">{session.aggregateError ?? "none"}</span>
      <span data-testid="dirty">{String(session.hasUnappliedChanges)}</span>
      <button
        type="button"
        onClick={() => session.saveValidatedWorkloads(lineToSave ?? [makeLine()])}
      >
        Save
      </button>
      <button type="button" onClick={() => session.markDraftDirty()}>
        Mark Dirty
      </button>
      <button type="button" onClick={() => session.clearWorkloads()}>
        Clear
      </button>
    </div>
  );
}

describe("WorkloadSessionProvider", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("renders deterministic empty, unhydrated state during SSR", () => {
    savePersistedWorkloads([makeLine()]);

    const html = renderToString(
      <WorkloadSessionProvider>
        <SessionInspector />
      </WorkloadSessionProvider>
    );

    expect(html).toContain('data-testid="hydrated">false<');
    expect(html).toContain('data-testid="line-count">0<');
    expect(html).toContain('data-testid="spend">none<');
  });

  it("hydrates persisted workloads on mount and recalculates analysis", () => {
    savePersistedWorkloads([makeLine()]);

    render(
      <WorkloadSessionProvider>
        <SessionInspector />
      </WorkloadSessionProvider>
    );

    expect(screen.getByTestId("hydrated")).toHaveTextContent("true");
    expect(screen.getByTestId("line-count")).toHaveTextContent("1");
    expect(screen.getByTestId("spend")).toHaveTextContent("7");
    expect(screen.getByTestId("dirty")).toHaveTextContent("false");
  });

  it("persists saved workloads, marks dirty without losing analysis, and clears cleanly", () => {
    render(
      <WorkloadSessionProvider>
        <SessionInspector />
      </WorkloadSessionProvider>
    );

    expect(screen.getByTestId("spend")).toHaveTextContent("none");

    // Save
    act(() => {
      screen.getByRole("button", { name: "Save" }).click();
    });
    expect(screen.getByTestId("spend")).toHaveTextContent("7");
    expect(screen.getByTestId("dirty")).toHaveTextContent("false");
    expect(loadPersistedWorkloads().validatedLines).toHaveLength(1);

    // Mark dirty preserves last validated analysis
    act(() => {
      screen.getByRole("button", { name: "Mark Dirty" }).click();
    });
    expect(screen.getByTestId("dirty")).toHaveTextContent("true");
    expect(screen.getByTestId("spend")).toHaveTextContent("7");

    // Saving again resets dirty flag
    act(() => {
      screen.getByRole("button", { name: "Save" }).click();
    });
    expect(screen.getByTestId("dirty")).toHaveTextContent("false");

    // Clear resets memory and storage
    act(() => {
      screen.getByRole("button", { name: "Clear" }).click();
    });
    expect(screen.getByTestId("line-count")).toHaveTextContent("0");
    expect(screen.getByTestId("spend")).toHaveTextContent("none");
    expect(window.localStorage.getItem(WORKLOAD_SESSION_STORAGE_KEY)).toBeNull();
  });

  it("guards save and clear calls before hydration so persisted data cannot be overwritten", () => {
    savePersistedWorkloads([makeLine({ id: "persisted-line" })]);

    function EarlyMutator() {
      const session = useWorkloadSession();
      if (!session.isHydrated) {
        // Attempt save/clear synchronously during pre-hydration render
        session.clearWorkloads();
        session.saveValidatedWorkloads([makeLine({ id: "overwrite-attempt" })]);
      }
      return (
        <span data-testid="first-id">
          {session.validatedLines[0]?.id ?? "none"}
        </span>
      );
    }

    render(
      <WorkloadSessionProvider>
        <EarlyMutator />
      </WorkloadSessionProvider>
    );

    expect(screen.getByTestId("first-id")).toHaveTextContent("persisted-line");
    expect(loadPersistedWorkloads().validatedLines[0]?.id).toBe(
      "persisted-line"
    );
  });

  it("handles cross-line aggregation RangeError safely in aggregateError", () => {
    const hugeLines = [
      makeLine({
        id: "huge-1",
        modelId: "gpt-6-luna",
        requestsPerMonth: 5_000_000_000_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 0,
      }),
      makeLine({
        id: "huge-2",
        modelId: "gpt-6-luna",
        requestsPerMonth: 5_000_000_000_000,
        inputTokensPerRequest: 1_000,
        outputTokensPerRequest: 0,
      }),
    ];

    render(
      <WorkloadSessionProvider>
        <SessionInspector lineToSave={hugeLines} />
      </WorkloadSessionProvider>
    );

    act(() => {
      screen.getByRole("button", { name: "Save" }).click();
    });

    expect(screen.getByTestId("spend")).toHaveTextContent("none");
    expect(screen.getByTestId("error").textContent).toContain(
      "maximum safe integer"
    );
  });

  it("returns null for useOptionalWorkloadSession and throws for useWorkloadSession outside provider", () => {
    function OptionalConsumer() {
      const session = useOptionalWorkloadSession();
      return (
        <span data-testid="optional">
          {session === null ? "null" : "present"}
        </span>
      );
    }

    render(<OptionalConsumer />);
    expect(screen.getByTestId("optional")).toHaveTextContent("null");

    function RequiredConsumer() {
      useWorkloadSession();
      return null;
    }

    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    expect(() => render(<RequiredConsumer />)).toThrow(
      /must be used within a WorkloadSessionProvider/i
    );
    consoleErrorSpy.mockRestore();
  });
});
