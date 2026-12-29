import WorkspaceHeader from "@/components/WorkspaceHeader";
import FieldGuideHome from "@/components/landing/FieldGuideHome";
import PlottedRoutePreloader from "@/components/landing/PlottedRoutePreloader";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <PlottedRoutePreloader />
      <WorkspaceHeader />
      <FieldGuideHome />
    </main>
  );
}
