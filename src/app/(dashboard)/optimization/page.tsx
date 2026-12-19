import type { Metadata } from "next";
import { OptimizationWorkspace } from "@/components/optimization/optimization-workspace";

export const metadata: Metadata = {
  title: "Optimization",
};

export default function OptimizationPage() {
  return (
    <div className="space-y-8">
      <section aria-labelledby="optimization-heading">
        <h1
          id="optimization-heading"
          className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
        >
          Optimization
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-secondary sm:text-base">
          Explore deterministic model downgrades, hypothetical routing splits,
          and Meterline committed-capacity scenarios against your validated
          workloads.
        </p>
      </section>

      <OptimizationWorkspace />
    </div>
  );
}
