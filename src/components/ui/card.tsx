import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border-subtle bg-surface text-foreground shadow-[var(--tw-shadow-card)] transition-colors duration-200 hover:border-border-default",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex items-start justify-between gap-3 p-5 pb-3", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("px-5 pb-5", className)} {...props} />;
}

export type BadgeTone = "neutral" | "violet" | "mint" | "blue" | "amber";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "border-border-subtle bg-elevated text-secondary",
  violet:
    "border-accent-violet/30 bg-[var(--tw-accent-violet-soft)] text-[#5b3fd6] dark:text-[#c7b8ff]",
  mint: "border-accent-mint/35 bg-[var(--tw-accent-mint-soft)] text-[#167d68] dark:text-[#6ee7cf]",
  blue: "border-accent-blue/35 bg-[var(--tw-accent-blue-soft)] text-[#2563c9] dark:text-[#93c1fd]",
  amber:
    "border-accent-amber/35 bg-[var(--tw-accent-amber-soft)] text-[#9a5400] dark:text-[#fcd34d]",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({
  tone = "neutral",
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight",
        badgeTones[tone],
        className
      )}
      {...props}
    />
  );
}
