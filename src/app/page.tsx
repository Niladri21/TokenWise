import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { AnalyticsPreview } from "@/components/landing/analytics-preview";
import { HeroSection } from "@/components/landing/hero-section";
import { HowItWorksSection } from "@/components/landing/how-it-works-section";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <AnalyticsPreview />
        <HowItWorksSection />
      </main>
      <Footer />
    </div>
  );
}
