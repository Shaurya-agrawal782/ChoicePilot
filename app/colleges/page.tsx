import type { Metadata } from "next";
import { Suspense } from "react";
import CollegeExplorerClient from "@/components/colleges/CollegeExplorerClient";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import PageIntroBand from "@/components/PageIntroBand";
import PlanningFooter from "@/components/PlanningFooter";
import { getAvailableCities } from "@/lib/colleges";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "College Explorer — ChoicePilot",
  description:
    "Search and filter engineering colleges across Madhya Pradesh by city, branch, type and fee.",
};

export default async function CollegesPage() {
  const availableCities = await getAvailableCities();

  return (
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <WorkspaceHeader active="colleges" />
      <PageIntroBand
        eyebrow="DISCOVER / COLLEGE EXPLORER"
        title="Explore engineering colleges."
        subtitle="Find MP B.Tech programmes by branch, city, college type and annual tuition."
      />

      <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-10">
        <Suspense
          fallback={
            <div className="flex flex-col items-center justify-center py-24 gap-3">
              <div className="w-6 h-6 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
              <span className="data-label text-xs font-mono text-muted">
                Loading explorer…
              </span>
            </div>
          }
        >
          <CollegeExplorerClient availableCities={availableCities} />
        </Suspense>
      </div>

      <PlanningFooter />
    </main>
  );
}
