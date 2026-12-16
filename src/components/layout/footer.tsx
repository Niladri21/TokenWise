import { siteConfig } from "@/config/site";
import { TokenWiseWordmark } from "@/components/ui/brand-mark";

export function Footer() {
  return (
    <footer className="border-t border-border-subtle bg-elevated/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1.5">
          <TokenWiseWordmark />
          <p className="text-xs text-muted">
            Built by {siteConfig.company}. Free AI cost intelligence for engineering teams.
          </p>
        </div>
        <p className="text-xs text-muted">
          Preview metrics shown on this page are illustrative placeholders only.
        </p>
      </div>
    </footer>
  );
}
