import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardLayout from "@/app/(dashboard)/layout";
import OptimizationPage from "@/app/(dashboard)/optimization/page";
import { ThemeProvider } from "@/components/theme/theme-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/optimization",
}));

describe("OptimizationPage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("renders the Optimization page inside DashboardLayout with empty state CTA to /workloads", () => {
    render(
      <ThemeProvider>
        <DashboardLayout>
          <OptimizationPage />
        </DashboardLayout>
      </ThemeProvider>
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Optimization" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /no validated workloads to optimize yet/i,
      })
    ).toBeInTheDocument();

    const cta = screen.getByRole("link", { name: /analyze a workload/i });
    expect(cta).toHaveAttribute("href", "/workloads");
  });
});
