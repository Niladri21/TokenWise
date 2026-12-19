import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ModelsPage from "@/app/(dashboard)/models/page";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { MODEL_CATALOG } from "@/lib/model-catalog/catalog";

describe("ModelsPage", () => {
  it("renders all verified catalogue entries with dynamic provider and tier counts", () => {
    render(
      <ThemeProvider>
        <ModelsPage />
      </ThemeProvider>
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Model Catalogue" })
    ).toBeInTheDocument();

    const grid = screen.getByTestId("model-catalog-grid");
    expect(grid.children).toHaveLength(MODEL_CATALOG.length);
    expect(screen.getByTestId("catalog-count")).toHaveTextContent(
      `Showing ${MODEL_CATALOG.length} of ${MODEL_CATALOG.length} verified models`
    );

    const providerSelect = screen.getByLabelText("Provider");
    expect(
      within(providerSelect).getByRole("option", {
        name: `All providers (${MODEL_CATALOG.length})`,
      })
    ).toBeInTheDocument();
    expect(
      within(providerSelect).getByRole("option", { name: "OpenAI (3)" })
    ).toBeInTheDocument();
    expect(
      within(providerSelect).getByRole("option", { name: "DeepSeek (2)" })
    ).toBeInTheDocument();

    const tierSelect = screen.getByLabelText("Tier");
    expect(
      within(tierSelect).getByRole("option", { name: "Flagship (5)" })
    ).toBeInTheDocument();
    expect(
      within(tierSelect).getByRole("option", { name: "Mid-tier (5)" })
    ).toBeInTheDocument();
    expect(
      within(tierSelect).getByRole("option", { name: "Budget (5)" })
    ).toBeInTheDocument();
  });

  it("supports search by display name, exact API ID, and provider", () => {
    render(<ModelsPage />);
    const searchInput = screen.getByLabelText("Search models");

    // Search by display name
    fireEvent.change(searchInput, { target: { value: "Claude Opus" } });
    expect(screen.getByTestId("catalog-count")).toHaveTextContent(
      `Showing 1 of ${MODEL_CATALOG.length} verified models`
    );
    expect(
      screen.getByTestId("model-card-anthropic-claude-opus-5-5")
    ).toBeInTheDocument();

    // Search by exact API ID
    fireEvent.change(searchInput, { target: { value: "deepseek-flash" } });
    expect(screen.getByTestId("catalog-count")).toHaveTextContent(
      `Showing 1 of ${MODEL_CATALOG.length} verified models`
    );
    expect(
      screen.getByTestId("model-card-deepseek-deepseek-flash")
    ).toBeInTheDocument();

    // Search by provider name
    fireEvent.change(searchInput, { target: { value: "Mistral" } });
    expect(screen.getByTestId("catalog-count")).toHaveTextContent(
      `Showing 3 of ${MODEL_CATALOG.length} verified models`
    );
  });

  it("supports provider filtering, tier filtering, combined filtering, clear filters, and empty state", () => {
    render(<ModelsPage />);
    const providerSelect = screen.getByLabelText("Provider");
    const tierSelect = screen.getByLabelText("Tier");
    const clearButton = screen.getByRole("button", { name: /clear filters/i });

    expect(clearButton).toBeDisabled();

    // Provider filter
    fireEvent.change(providerSelect, { target: { value: "google_gemini" } });
    expect(screen.getByTestId("catalog-count")).toHaveTextContent(
      `Showing 2 of ${MODEL_CATALOG.length} verified models`
    );
    expect(clearButton).toBeEnabled();

    // Combined filter: Google Gemini + Budget -> empty state (gemini-3.8-flash excluded)
    fireEvent.change(tierSelect, { target: { value: "budget" } });
    expect(screen.getByTestId("catalog-count")).toHaveTextContent(
      `Showing 0 of ${MODEL_CATALOG.length} verified models`
    );
    expect(
      screen.getByRole("heading", { name: /no models match your filters/i })
    ).toBeInTheDocument();

    // Clear filters restores full catalogue
    fireEvent.click(screen.getByRole("button", { name: /reset filters/i }));
    expect(screen.getByTestId("catalog-count")).toHaveTextContent(
      `Showing ${MODEL_CATALOG.length} of ${MODEL_CATALOG.length} verified models`
    );
    expect(clearButton).toBeDisabled();

    // Tier-only filter
    fireEvent.change(tierSelect, { target: { value: "flagship" } });
    expect(screen.getByTestId("catalog-count")).toHaveTextContent(
      `Showing 5 of ${MODEL_CATALOG.length} verified models`
    );
  });

  it("represents missing optional pricing, long-context, DeepSeek time-dependent schedule, and Gemini validUntil honestly", () => {
    render(<ModelsPage />);

    // Mistral Small 4: missing cached input & batch rates -> Not listed / Not verified
    const mistralSmall = screen.getByTestId(
      "model-card-mistral-mistral-small-2603"
    );
    expect(within(mistralSmall).getByText("Not listed")).toBeInTheDocument();
    expect(within(mistralSmall).getByText("Not verified")).toBeInTheDocument();

    // OpenAI GPT-6.3 Astra: long-context > 272,000 + batch/cache stacking
    const astra = screen.getByTestId("model-card-openai-gpt-6.3-astra");
    expect(
      within(astra).getByText(/long-context > 272,000/i)
    ).toBeInTheDocument();
    expect(within(astra).getByText("Batch + cache stack")).toBeInTheDocument();

    // DeepSeek V4 Pro: conservative peak fallback + UTC time-dependent schedule & holiday policy
    const deepseekPro = screen.getByTestId(
      "model-card-deepseek-deepseek-v4-pro"
    );
    expect(
      within(deepseekPro).getByText("Conservative Peak Fallback")
    ).toBeInTheDocument();
    expect(
      within(deepseekPro).getByText("Peak / Off-Peak UTC")
    ).toBeInTheDocument();
    expect(
      within(deepseekPro).getByText(/chinese public holidays/i)
    ).toBeInTheDocument();
    expect(within(deepseekPro).getByText("Not verified")).toBeInTheDocument();

    // Google Gemini 4 Carbon: scheduled validUntil 2027-01-11
    const carbon = screen.getByTestId(
      "model-card-google_gemini-gemini-4-carbon"
    );
    expect(
      within(carbon).getByText("Valid until 2027-01-11")
    ).toBeInTheDocument();

    // Groq GPT-OSS 120B: explicit non-stacking
    const groq120 = screen.getByTestId(
      "model-card-hosted_open_weight-openai/gpt-oss-120b"
    );
    expect(
      within(groq120).getByText("Batch + cache do not stack")
    ).toBeInTheDocument();
  });
});
