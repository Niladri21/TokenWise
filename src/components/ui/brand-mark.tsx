import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
}

export function TokenWiseWordmark({ className }: BrandMarkProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        aria-hidden="true"
        className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-border-default bg-surface shadow-xs"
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
      <span className="text-base font-semibold tracking-tight text-foreground">
        Token<span className="text-[#3b7be5] dark:text-accent-blue">Wise</span>
      </span>
    </span>
  );
}
