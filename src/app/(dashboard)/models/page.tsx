import type { Metadata } from "next";
import { ModelCatalogBrowser } from "@/components/models/model-catalog-browser";
import { Badge } from "@/components/ui/card";
import { MODEL_CATALOG } from "@/lib/model-catalog/catalog";

export const metadata: Metadata = {
  title: "Model Catalogue",
};

export default function ModelsPage() {
  const providerCount = new Set(MODEL_CATALOG.map((model) => model.provider))
    .size;

  return (
    <div className="space-y-8">
      <section
        aria-labelledby="models-heading"
        className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <h1
            id="models-heading"
            className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Model Catalogue
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-secondary sm:text-base">
            Compare verified LLM API pricing, context windows, and supported
            cost-optimization levers across providers.
          </p>
        </div>

        <Badge tone="blue" className="w-fit shrink-0 whitespace-nowrap">
          {MODEL_CATALOG.length} verified models · {providerCount} providers
        </Badge>
      </section>

      <section aria-label="Model catalogue browser">
        <ModelCatalogBrowser models={MODEL_CATALOG} />
      </section>
    </div>
  );
}
