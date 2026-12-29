import LandingHero from "@/components/landing/LandingHero";
import DecisionStorySection from "@/components/landing/DecisionStorySection";
import RecommendationPreviewSection from "@/components/landing/RecommendationPreviewSection";

export default function Home() {
  return (
    <main>
      <LandingHero />
      <DecisionStorySection />
      <RecommendationPreviewSection />
    </main>
  );
}

