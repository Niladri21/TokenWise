import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Card({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "surface-glass rounded-2xl transition-colors duration-200 hover:border-border-default",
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

type BadgeTone = "neutral" | "violet" | "blue" | "amber";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "border-border-subtle bg-surface/80 text-secondary",
  violet:
    "border-accent-violet/30 bg-[var(--tw-accent-violet-soft)] text-[#c4b5fd]",
  blue: "border-accent-blue/30 bg-[var(--tw-accent-blue-soft)] text-[#7dd3fc]",
  amber:
    "border-accent-amber/30 bg-[var(--tw-accent-amber-soft)] text-[#fde68a]",
};

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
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
