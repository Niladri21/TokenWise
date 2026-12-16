import { siteConfig } from "@/config/site";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/card";

export function HeroSection() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="relative overflow-hidden border-b border-border-subtle"
    >
      {/* Subtle ambient backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-analytics-grid opacity-70"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(139,92,246,0.22)_0%,rgba(56,189,248,0.1)_42%,transparent_72%)] blur-2xl"
      />

      <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pb-24 sm:pt-24 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-6 flex justify-center">
            <Badge tone="blue" className="px-3 py-1">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-accent-blue"
              />
              AI Cost Intelligence Platform
            </Badge>
          </div>

          <h1
            id="hero-heading"
            className="text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl"
          >
            <span className="text-gradient-brand">{siteConfig.tagline}</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-relaxed text-secondary sm:text-lg">
            TokenWise helps developers, founders, and engineering teams understand,
            compare, and optimize monthly LLM API spending—bringing clear cost
            visibility across models, token profiles, and providers.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <ButtonLink href="#preview" variant="primary" size="lg" className="w-full sm:w-auto">
              Optimize your AI spend
              <svg
                aria-hidden="true"
                viewBox="0 0 16 16"
                className="h-4 w-4"
                fill="none"
              >
                <path
                  d="M3.5 8h9m0 0L9 4.5M12.5 8 9 11.5"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </ButtonLink>

            <ButtonLink href="#how-it-works" variant="secondary" size="lg" className="w-full sm:w-auto">
              See how it works
            </ButtonLink>
          </div>

          <dl className="mx-auto mt-12 grid max-w-2xl grid-cols-1 gap-4 border-t border-border-subtle pt-8 text-left sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                Cost clarity
              </dt>
              <dd className="mt-1 text-sm text-secondary">
                Input, output, and caching drivers surfaced in one view.
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                Provider neutral
              </dt>
              <dd className="mt-1 text-sm text-secondary">
                Compare frontier and fast-tier models side by side.
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wider text-muted">
                Built for teams
              </dt>
              <dd className="mt-1 text-sm text-secondary">
                Free web platform with shareable optimization insights.
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
