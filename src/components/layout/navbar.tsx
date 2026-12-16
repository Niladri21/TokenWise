import Link from "next/link";
import { siteConfig } from "@/config/site";
import { TokenWiseWordmark } from "@/components/ui/brand-mark";
import { Badge } from "@/components/ui/card";

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-canvas/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label={`${siteConfig.name} home`}
          className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue/70 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
        >
          <TokenWiseWordmark />
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-7 sm:flex">
          {siteConfig.navigation.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-blue/70 focus-visible:rounded-sm"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <Badge tone="violet">Foundation Preview</Badge>
        </div>
      </div>
    </header>
  );
}
