import type { SVGProps } from "react";
import type { DashboardIconId } from "@/config/navigation";
import { cn } from "@/lib/utils";

export interface IconProps extends SVGProps<SVGSVGElement> {
  className?: string;
}

const baseIconClass = "h-5 w-5 shrink-0";

function createSvgProps(className?: string, props?: IconProps): SVGProps<SVGSVGElement> {
  return {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    ...props,
    className: cn(baseIconClass, className),
  };
}

export function OverviewIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function WorkloadsIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <path d="M12 3.5 3.5 8l8.5 4.5L20.5 8 12 3.5Z" />
      <path d="M3.5 12.25 12 16.75l8.5-4.5" />
      <path d="M3.5 16.5 12 21l8.5-4.5" />
    </svg>
  );
}

export function ModelsIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <rect x="7" y="7" width="10" height="10" rx="2" />
      <path d="M9.5 3.5V7M14.5 3.5V7M9.5 17v3.5M14.5 17v3.5M3.5 9.5H7M3.5 14.5H7M17 9.5h3.5M17 14.5h3.5" />
    </svg>
  );
}

export function OptimizationIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <path d="M4 17.5 9.5 12l3.5 3.5L20 8.5" />
      <path d="M15.5 8.5H20V13" />
    </svg>
  );
}

export function ReportsIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <path d="M7 3.5h7.5L19 8v12.5H7a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 7 3.5Z" />
      <path d="M14.5 3.5V8H19" />
      <path d="M9 12.5h6M9 16h4" />
    </svg>
  );
}

export function SettingsIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.75v2M12 18.25v2M5.75 5.75l1.4 1.4M16.85 16.85l1.4 1.4M3.75 12h2M18.25 12h2M5.75 18.25l1.4-1.4M16.85 7.15l1.4-1.4" />
    </svg>
  );
}

export function MenuIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function CloseIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

export function PanelLeftCloseIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <rect x="3.5" y="4" width="17" height="16" rx="2" />
      <path d="M9.5 4v16" />
      <path d="m15.5 9.5-2.5 2.5 2.5 2.5" />
    </svg>
  );
}

export function PanelLeftOpenIcon({ className, ...props }: IconProps) {
  return (
    <svg {...createSvgProps(className, props)}>
      <rect x="3.5" y="4" width="17" height="16" rx="2" />
      <path d="M9.5 4v16" />
      <path d="m13.5 9.5 2.5 2.5-2.5 2.5" />
    </svg>
  );
}

const NAV_ICON_MAP: Record<DashboardIconId, typeof OverviewIcon> = {
  overview: OverviewIcon,
  workloads: WorkloadsIcon,
  models: ModelsIcon,
  optimization: OptimizationIcon,
  reports: ReportsIcon,
  settings: SettingsIcon,
};

export function DashboardNavIcon({
  icon,
  className,
}: {
  icon: DashboardIconId;
  className?: string;
}) {
  const Component = NAV_ICON_MAP[icon];
  return <Component className={className} />;
}
