"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  DASHBOARD_NAV_ITEMS,
  isNavItemActive,
} from "@/config/navigation";
import { TokenWiseWordmark } from "@/components/ui/brand-mark";
import {
  CloseIcon,
  DashboardNavIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
} from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export interface SidebarProps {
  pathname: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

function CompactBrandMark() {
  return (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-default bg-surface shadow-xs"
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M4.5 7.5H19.5M12 7.5V18.5"
          stroke="#8065E8"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="18" cy="17" r="2.2" fill="#5798F7" />
      </svg>
    </span>
  );
}

function NavList({
  pathname,
  collapsed,
  onNavigate,
}: {
  pathname: string | null;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Dashboard navigation" className="flex-1 space-y-1 px-3 py-4">
      {DASHBOARD_NAV_ITEMS.map((item) => {
        const active = isNavItemActive(pathname, item.href);

        return (
          <Link
            key={item.id}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            aria-label={collapsed ? item.label : undefined}
            title={collapsed ? item.label : undefined}
            className={cn(
              "group flex items-center rounded-xl text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
              collapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2.5",
              active
                ? "bg-[var(--tw-accent-violet-soft)] text-accent-violet"
                : "text-secondary hover:bg-surface-hover hover:text-foreground"
            )}
          >
            <DashboardNavIcon
              icon={item.icon}
              className={cn(
                "transition-colors",
                active
                  ? "text-accent-violet"
                  : "text-muted group-hover:text-foreground"
              )}
            />
            {collapsed ? (
              <span className="sr-only">{item.label}</span>
            ) : (
              <span className="truncate">{item.label}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar({
  pathname,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  useEffect(() => {
    if (!mobileOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onMobileClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen, onMobileClose]);

  return (
    <>
      {/* Desktop / Tablet Sidebar */}
      <aside
        aria-label="Primary sidebar"
        className={cn(
          "hidden shrink-0 flex-col border-r border-border-subtle bg-surface transition-[width] duration-200 lg:flex",
          collapsed ? "w-[72px]" : "w-[240px]"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-border-subtle",
            collapsed ? "justify-center px-2" : "px-5"
          )}
        >
          <Link
            href="/overview"
            aria-label="TokenWise Overview"
            className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
          >
            {collapsed ? <CompactBrandMark /> : <TokenWiseWordmark />}
          </Link>
        </div>

        <NavList pathname={pathname} collapsed={collapsed} />

        <div className="border-t border-border-subtle p-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex w-full items-center rounded-xl py-2 text-sm font-medium text-secondary transition-colors duration-150 hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface",
              collapsed ? "justify-center px-2" : "gap-3 px-3"
            )}
          >
            {collapsed ? <PanelLeftOpenIcon /> : <PanelLeftCloseIcon />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
          id="dashboard-mobile-drawer"
        >
          <div
            aria-hidden="true"
            onClick={onMobileClose}
            className="fixed inset-0 bg-black/50 transition-opacity"
          />

          <div className="relative z-10 flex h-full w-[264px] max-w-[82vw] flex-col border-r border-border-subtle bg-surface shadow-[var(--tw-shadow-card)]">
            <div className="flex h-16 items-center justify-between border-b border-border-subtle px-4">
              <Link
                href="/overview"
                onClick={onMobileClose}
                aria-label="TokenWise Overview"
                className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <TokenWiseWordmark />
              </Link>
              <button
                type="button"
                onClick={onMobileClose}
                aria-label="Close navigation menu"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-secondary transition-colors hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <CloseIcon />
              </button>
            </div>

            <NavList
              pathname={pathname}
              collapsed={false}
              onNavigate={onMobileClose}
            />
          </div>
        </div>
      )}
    </>
  );
}
