"use client";

import { getActiveNavItem } from "@/config/navigation";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { MenuIcon } from "@/components/ui/icons";

export interface TopbarProps {
  pathname: string | null;
  mobileMenuOpen: boolean;
  onOpenMobileMenu: () => void;
}

export function Topbar({
  pathname,
  mobileMenuOpen,
  onOpenMobileMenu,
}: TopbarProps) {
  const activeItem = getActiveNavItem(pathname);
  const pageTitle = activeItem?.label ?? "Dashboard";

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-border-subtle bg-surface/95 px-4 backdrop-blur-xs sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          aria-controls="dashboard-mobile-drawer"
          aria-expanded={mobileMenuOpen}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface text-secondary transition-colors hover:border-border-accent hover:bg-surface-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring lg:hidden"
        >
          <MenuIcon />
        </button>

        <span
          data-testid="topbar-title"
          className="truncate text-base font-semibold tracking-tight text-foreground"
        >
          {pageTitle}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <ThemeToggle />
      </div>
    </header>
  );
}
