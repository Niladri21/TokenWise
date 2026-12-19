export type DashboardIconId =
  | "overview"
  | "workloads"
  | "models"
  | "optimization"
  | "reports"
  | "settings";

export interface DashboardNavItem {
  id: DashboardIconId;
  label: string;
  href: string;
  icon: DashboardIconId;
}

export const DASHBOARD_NAV_ITEMS: readonly DashboardNavItem[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/overview",
    icon: "overview",
  },
  {
    id: "workloads",
    label: "Workloads",
    href: "/workloads",
    icon: "workloads",
  },
  {
    id: "models",
    label: "Model Catalogue",
    href: "/models",
    icon: "models",
  },
  {
    id: "optimization",
    label: "Optimization",
    href: "/optimization",
    icon: "optimization",
  },
  {
    id: "reports",
    label: "Reports",
    href: "/reports",
    icon: "reports",
  },
  {
    id: "settings",
    label: "Settings",
    href: "/settings",
    icon: "settings",
  },
] as const;

export function isNavItemActive(
  pathname: string | null | undefined,
  href: string
): boolean {
  if (!pathname) {
    return false;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function getActiveNavItem(
  pathname: string | null | undefined
): DashboardNavItem | undefined {
  return DASHBOARD_NAV_ITEMS.find((item) => isNavItemActive(pathname, item.href));
}
