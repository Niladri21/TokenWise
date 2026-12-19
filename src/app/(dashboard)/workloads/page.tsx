import type { Metadata } from "next";
import { Badge, Card, CardContent, CardHeader } from "@/components/ui/card";
import { WorkloadsWorkspace } from "@/components/workload/workloads-workspace";

export const metadata: Metadata = {
  title: "Workloads",
};

const WORKLOAD_GUIDANCE = [
  {
    id: "one-line-per-workload",
    title: "One line per configuration",
    dotClass: "bg-accent-violet",
    description:
      "Each workload line represents one AI workload configuration, pairing a provider and model with its task type and quality tier.",
  },
  {
    id: "accurate-estimates",
    title: "Accurate volume estimates",
    dotClass: "bg-accent-blue",
    description:
      "Reliable monthly request volumes and average input/output token counts per request improve downstream cost analysis.",
  },
  {
    id: "optimization-levers",
    title: "Caching & batch eligibility",
    dotClass: "bg-accent-mint",
    description:
      "Cacheable prefix share and batch-eligible share directly affect which optimization opportunities apply to each workload.",
  },
] as const;

export default function WorkloadsPage() {
  return (
    <div className="space-y-8">
      {/* A. Page Heading */}
      <section
        aria-labelledby="workloads-heading"
        className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <h1
            id="workloads-heading"
            className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Workloads
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-secondary sm:text-base">
            Define the AI workloads your team runs to understand their costs and
            identify optimization opportunities.
          </p>
        </div>

        <Badge tone="blue" className="w-fit shrink-0 whitespace-nowrap">
          Supports multiple workload lines
        </Badge>
      </section>

      {/* B. Workload Input & Live Cost Analysis Workspace */}
      <WorkloadsWorkspace />

      {/* C. Supporting Guidance */}
      <section aria-labelledby="workload-guidance-heading">
        <Card>
          <CardHeader>
            <div>
              <h2
                id="workload-guidance-heading"
                className="text-base font-semibold text-foreground"
              >
                Tips for accurate workload modeling
              </h2>
              <p className="mt-1 text-xs text-muted">
                How your workload definitions inform upcoming cost analysis.
              </p>
            </div>
            <Badge tone="neutral" className="shrink-0 whitespace-nowrap">
              Guidance
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {WORKLOAD_GUIDANCE.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border-subtle bg-elevated/60 p-4"
                >
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
                    />
                    <h3 className="text-sm font-medium text-foreground">
                      {item.title}
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-secondary">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
