import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { WorkloadSessionProvider } from "@/components/workload/workload-session-provider";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <WorkloadSessionProvider>
      <DashboardShell>{children}</DashboardShell>
    </WorkloadSessionProvider>
  );
}
