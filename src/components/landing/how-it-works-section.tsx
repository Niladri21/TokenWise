import { Card, CardContent, CardHeader } from "@/components/ui/card";

const STEPS = [
  {
    number: "01",
    title: "Capture your LLM workload",
    description:
      "Describe your models, monthly request volume, and token patterns—or paste high-level usage details into guided AI intake.",
  },
  {
    number: "02",
    title: "Benchmark across providers",
    description:
      "Inspect normalized monthly costs across frontier, balanced, and lightweight models with transparent assumptions.",
  },
  {
    number: "03",
    title: "Prioritize high-leverage savings",
    description:
      "Review concrete optimization levers—model tiering, prompt caching, and batching—without sacrificing output quality.",
  },
] as const;

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="border-t border-border-subtle bg-elevated/35"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-violet">
            How TokenWise Works
          </p>
          <h2
            id="how-it-works-heading"
            className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            From opaque API invoices to actionable cost decisions
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEPS.map((step) => (
            <Card key={step.number}>
              <CardHeader>
                <span className="font-mono text-xs font-semibold text-accent-blue">
                  STEP {step.number}
                </span>
              </CardHeader>
              <CardContent>
                <h3 className="text-base font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary">
                  {step.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
