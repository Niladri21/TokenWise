import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
}

export function TokenWiseWordmark({ className }: BrandMarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-border-accent bg-elevated shadow-[0_0_20px_-6px_rgba(139,92,246,0.65)]"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient
              id="tw-wordmark-grad"
              x1="3"
              y1="4"
              x2="21"
              y2="20"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#8B5CF6" />
              <stop offset="1" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <path
            d="M4.5 7.5H19.5M12 7.5V18.5"
            stroke="url(#tw-wordmark-grad)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="18" cy="17" r="2.2" fill="#38BDF8" />
        </svg>
      </span>
      <span className="text-base font-semibold tracking-tight text-foreground">
        Token<span className="text-accent-blue">Wise</span>
      </span>
    </span>
  );
}
