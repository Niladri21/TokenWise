"use client";

import { useCallback, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/dashboard/sidebar";
import { Topbar } from "@/components/dashboard/topbar";

export interface DashboardShellProps {
  children: ReactNode;
}

export function DashboardShell({ children }: DashboardShellProps) {
  const pathname = usePathname();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const handleToggleCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const handleOpenMobileMenu = useCallback(() => {
    setMobileDrawerOpen(true);
  }, []);

  const handleCloseMobileMenu = useCallback(() => {
    setMobileDrawerOpen(false);
  }, []);

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-canvas text-foreground">
      <Sidebar
        pathname={pathname}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
        mobileOpen={mobileDrawerOpen}
        onMobileClose={handleCloseMobileMenu}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          pathname={pathname}
          mobileMenuOpen={mobileDrawerOpen}
          onOpenMobileMenu={handleOpenMobileMenu}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
