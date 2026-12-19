"use client";

import { useMemo, useState } from "react";
import { ModelCatalogCard } from "@/components/models/model-catalog-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatProviderLabel } from "@/components/workload/formatters";
import type { LLMProvider, ModelCatalogEntry, ModelTier } from "@/types";

const PROVIDER_ORDER: readonly LLMProvider[] = [
  "openai",
  "anthropic",
  "google_gemini",
  "mistral",
  "deepseek",
  "hosted_open_weight",
];

const TIER_ORDER: ReadonlyArray<{ value: ModelTier; label: string }> = [
  { value: "flagship", label: "Flagship" },
  { value: "mid_tier", label: "Mid-tier" },
  { value: "budget", label: "Budget" },
];

const controlClass =
  "w-full rounded-lg border border-border-default bg-elevated/90 px-3 py-2 text-sm text-foreground placeholder:text-muted transition-colors hover:border-border-accent focus:outline-none focus:ring-2 focus:ring-accent-blue/60";

export interface ModelCatalogBrowserProps {
  models: readonly ModelCatalogEntry[];
}

export function ModelCatalogBrowser({ models }: ModelCatalogBrowserProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProvider, setSelectedProvider] = useState<
    "all" | LLMProvider
  >("all");
  const [selectedTier, setSelectedTier] = useState<"all" | ModelTier>("all");

  const providerCounts = useMemo(() => {
    const counts: Record<LLMProvider, number> = {
      openai: 0,
      anthropic: 0,
      google_gemini: 0,
      mistral: 0,
      deepseek: 0,
      hosted_open_weight: 0,
    };
    for (const model of models) {
      counts[model.provider] += 1;
    }
    return counts;
  }, [models]);

  const tierCounts = useMemo(() => {
    const counts: Record<ModelTier, number> = {
      flagship: 0,
      mid_tier: 0,
      budget: 0,
    };
    for (const model of models) {
      counts[model.tier] += 1;
    }
    return counts;
  }, [models]);

  const filteredModels = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    return models.filter((model) => {
      if (selectedProvider !== "all" && model.provider !== selectedProvider) {
        return false;
      }
      if (selectedTier !== "all" && model.tier !== selectedTier) {
        return false;
      }
      if (normalizedSearch.length > 0) {
        const providerLabel = formatProviderLabel(model.provider).toLowerCase();
        const matchesName = model.displayName
          .toLowerCase()
          .includes(normalizedSearch);
        const matchesId = model.id.toLowerCase().includes(normalizedSearch);
        const matchesProvider =
          providerLabel.includes(normalizedSearch) ||
          model.provider.toLowerCase().includes(normalizedSearch);

        if (!matchesName && !matchesId && !matchesProvider) {
          return false;
        }
      }
      return true;
    });
  }, [models, searchQuery, selectedProvider, selectedTier]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    selectedProvider !== "all" ||
    selectedTier !== "all";

  function handleClearFilters() {
    setSearchQuery("");
    setSelectedProvider("all");
    setSelectedTier("all");
  }

  return (
    <div className="space-y-6">
      {/* Filter Controls */}
      <Card>
        <CardContent className="pt-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12 md:items-end">
            <div className="space-y-1.5 md:col-span-5">
              <label
                htmlFor="model-catalog-search"
                className="block text-xs font-medium text-secondary"
              >
                Search models
              </label>
              <input
                id="model-catalog-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by name, API ID, or provider..."
                className={controlClass}
              />
            </div>

            <div className="space-y-1.5 md:col-span-3">
              <label
                htmlFor="model-catalog-provider"
                className="block text-xs font-medium text-secondary"
              >
                Provider
              </label>
              <select
                id="model-catalog-provider"
                value={selectedProvider}
                onChange={(event) =>
                  setSelectedProvider(
                    event.target.value as "all" | LLMProvider
                  )
                }
                className={controlClass}
              >
                <option value="all">All providers ({models.length})</option>
                {PROVIDER_ORDER.map((provider) => (
                  <option key={provider} value={provider}>
                    {formatProviderLabel(provider)} ({providerCounts[provider]})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label
                htmlFor="model-catalog-tier"
                className="block text-xs font-medium text-secondary"
              >
                Tier
              </label>
              <select
                id="model-catalog-tier"
                value={selectedTier}
                onChange={(event) =>
                  setSelectedTier(event.target.value as "all" | ModelTier)
                }
                className={controlClass}
              >
                <option value="all">All tiers ({models.length})</option>
                {TIER_ORDER.map((tier) => (
                  <option key={tier.value} value={tier.value}>
                    {tier.label} ({tierCounts[tier.value]})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <Button
                type="button"
                variant="secondary"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
                className="w-full"
              >
                Clear filters
              </Button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs text-secondary">
            <p role="status" aria-live="polite" data-testid="catalog-count">
              Showing{" "}
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {filteredModels.length}
              </span>{" "}
              of{" "}
              <span className="font-mono font-semibold text-foreground tabular-nums">
                {models.length}
              </span>{" "}
              verified models
            </p>
            <p className="text-muted">
              All rates in USD per 1M tokens · Missing discounts are never
              inferred
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Catalogue Grid or Empty State */}
      {filteredModels.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center">
            <h2 className="text-base font-semibold text-foreground">
              No models match your filters
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-secondary">
              Try a different search query, provider, or tier filter to view
              verified models in the catalogue.
            </p>
            <div className="mt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={handleClearFilters}
              >
                Reset filters
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div
          data-testid="model-catalog-grid"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {filteredModels.map((model) => (
            <ModelCatalogCard
              key={`${model.provider}:${model.id}`}
              model={model}
            />
          ))}
        </div>
      )}
    </div>
  );
}
