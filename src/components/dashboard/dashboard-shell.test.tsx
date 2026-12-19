import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { DASHBOARD_NAV_ITEMS } from "@/config/navigation";

let mockPathname = "/workloads";

vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

function renderShell(pathname = "/workloads") {
  mockPathname = pathname;
  return render(
    <ThemeProvider>
      <DashboardShell>
        <div>Dashboard child content</div>
      </DashboardShell>
    </ThemeProvider>
  );
}

describe("DashboardShell", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove("dark");
  });

  it("renders all six navigation items, active route state, topbar title, and main content", () => {
    renderShell("/workloads");

    const sidebar = screen.getByLabelText("Primary sidebar");
    for (const item of DASHBOARD_NAV_ITEMS) {
      const link = within(sidebar).getByRole("link", { name: item.label });
      expect(link).toHaveAttribute("href", item.href);
    }

    const activeLink = within(sidebar).getByRole("link", {
      name: "Workloads",
    });
    expect(activeLink).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("topbar-title")).toHaveTextContent("Workloads");
    expect(screen.getByText("Dashboard child content")).toBeInTheDocument();
  });

  it("collapses and expands the desktop sidebar cleanly", () => {
    renderShell("/overview");

    const collapseButton = screen.getByRole("button", {
      name: /collapse sidebar/i,
    });
    expect(collapseButton).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(collapseButton);

    const expandButton = screen.getByRole("button", {
      name: /expand sidebar/i,
    });
    expect(expandButton).toHaveAttribute("aria-expanded", "false");

    const sidebar = screen.getByLabelText("Primary sidebar");
    expect(sidebar.className).toContain("w-[72px]");

    fireEvent.click(expandButton);
    expect(sidebar.className).toContain("w-[240px]");
  });

  it("opens the mobile drawer, closes on Escape, and closes on navigation click", () => {
    renderShell("/models");

    const openButton = screen.getByRole("button", {
      name: /open navigation menu/i,
    });
    fireEvent.click(openButton);

    const drawer = screen.getByRole("dialog", {
      name: /mobile navigation drawer/i,
    });
    expect(drawer).toBeInTheDocument();

    // Escape closes drawer
    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: /mobile navigation drawer/i })
    ).not.toBeInTheDocument();

    // Re-open and click a navigation link to close
    fireEvent.click(openButton);
    const reopenedDrawer = screen.getByRole("dialog", {
      name: /mobile navigation drawer/i,
    });
    fireEvent.click(within(reopenedDrawer).getByRole("link", { name: "Reports" }));

    expect(
      screen.queryByRole("dialog", { name: /mobile navigation drawer/i })
    ).not.toBeInTheDocument();
  });

  it("renders ThemeToggle inside Topbar and switches themes cleanly", () => {
    renderShell("/settings");

    const toggle = screen.getByRole("button", {
      name: /switch to light theme/i,
    });
    fireEvent.click(toggle);

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(
      screen.getByRole("button", { name: /switch to dark theme/i })
    ).toBeInTheDocument();
  });
});
