import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import OverviewPage from "@/app/(dashboard)/overview/page";

describe("OverviewPage", () => {
  it("renders the welcome section, CTA to /workloads, KPI cards, demo indicators, optimization examples, and empty activity state", () => {
    render(<OverviewPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Overview" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /understand your ai spending and discover opportunities to optimize costs\./i
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: /analyze a workload/i })
    ).toHaveAttribute("href", "/workloads");

    // Four KPI cards
    expect(screen.getByText("Current Monthly Spend")).toBeInTheDocument();
    expect(screen.getByText("Optimized Monthly Spend")).toBeInTheDocument();
    expect(screen.getByText("Potential Monthly Savings")).toBeInTheDocument();
    expect(screen.getByText("Models Available")).toBeInTheDocument();

    // Explicit demo data indicators
    expect(screen.getAllByText("Demo data").length).toBeGreaterThanOrEqual(4);

    // Three example optimization categories
    expect(screen.getByText("Model downgrade")).toBeInTheDocument();
    expect(screen.getByText("Prompt caching")).toBeInTheDocument();
    expect(screen.getByText("Batch processing")).toBeInTheDocument();
    expect(screen.getByText("Examples")).toBeInTheDocument();

    // Getting-started empty activity state
    expect(screen.getByText("Recent Activity")).toBeInTheDocument();
    expect(screen.getByText("No analyses yet")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /start your first analysis/i })
    ).toHaveAttribute("href", "/workloads");
  });
});
