import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardLayout from "@/app/(dashboard)/layout";
import WorkloadsPage from "@/app/(dashboard)/workloads/page";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { WorkloadSessionProvider } from "@/components/workload/workload-session-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/workloads",
}));

describe("WorkloadsPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("mounts WorkloadSessionProvider inside DashboardLayout and renders WorkloadsPage cleanly", () => {
    render(
      <ThemeProvider>
        <DashboardLayout>
          <WorkloadsPage />
        </DashboardLayout>
      </ThemeProvider>
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Workloads" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /define the ai workloads your team runs to understand their costs and identify optimization opportunities\./i
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText(/supports multiple workload lines/i)
    ).toBeInTheDocument();

    // Existing WorkloadForm mounted with initial line
    expect(
      screen.getByRole("form", { name: /workload configuration form/i })
    ).toBeInTheDocument();
    expect(screen.getByText("LINE 01")).toBeInTheDocument();

    // Supporting guidance points
    expect(screen.getByText("One line per configuration")).toBeInTheDocument();
    expect(screen.getByText("Accurate volume estimates")).toBeInTheDocument();
    expect(screen.getByText("Caching & batch eligibility")).toBeInTheDocument();
  });

  it("preserves multi-line addition and Zod validation behavior through the page", () => {
    render(
      <WorkloadSessionProvider>
        <WorkloadsPage />
      </WorkloadSessionProvider>
    );

    // Add a second line
    fireEvent.click(
      screen.getByRole("button", { name: /\+ add workload line/i })
    );
    expect(screen.getByTestId("workload-line-1")).toBeInTheDocument();

    // Remove the second line so we validate one line
    fireEvent.click(
      screen.getByRole("button", { name: /remove workload line 2/i })
    );
    expect(screen.queryByTestId("workload-line-1")).not.toBeInTheDocument();

    // Submitting empty required fields triggers existing Zod validation errors
    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));
    expect(screen.getByText("Model ID is required")).toBeInTheDocument();

    // Filling valid fields passes existing Zod validation
    fireEvent.change(screen.getByLabelText("Model ID"), {
      target: { value: "gpt-6.2-sol" },
    });
    fireEvent.change(screen.getByLabelText("Requests / Month"), {
      target: { value: "50000" },
    });
    fireEvent.change(screen.getByLabelText("Input Tokens / Request"), {
      target: { value: "1200" },
    });
    fireEvent.change(screen.getByLabelText("Output Tokens / Request"), {
      target: { value: "300" },
    });

    fireEvent.click(screen.getByRole("button", { name: /validate workload/i }));
    expect(
      screen.getByText(/validated 1 workload line successfully\./i)
    ).toBeInTheDocument();
  });
});
