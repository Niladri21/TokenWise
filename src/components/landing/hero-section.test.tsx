import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroSection } from "@/components/landing/hero-section";

describe("HeroSection", () => {
  it("renders the tagline and primary/secondary calls to action", () => {
    render(<HeroSection />);

    expect(
      screen.getByRole("heading", { level: 1, name: /stop overpaying for ai\./i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: /optimize your ai spend/i })
    ).toHaveAttribute("href", "#preview");

    expect(
      screen.getByRole("link", { name: /see how it works/i })
    ).toHaveAttribute("href", "#how-it-works");
  });
});
