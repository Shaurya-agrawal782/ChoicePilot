import WorkspaceHeader from "@/components/WorkspaceHeader";
import FieldGuideHome from "@/components/landing/FieldGuideHome";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <WorkspaceHeader />
      <FieldGuideHome />
    </main>
  );
}
