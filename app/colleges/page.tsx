import type { Metadata } from "next";
import { Suspense } from "react";
import CollegeExplorerClient from "@/components/colleges/CollegeExplorerClient";
import WorkspaceHeader from "@/components/WorkspaceHeader";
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
    <main className="min-h-screen bg-paper text-ink">
      <WorkspaceHeader active="colleges" />

      {/* Page Header */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 pt-12 pb-10 md:pt-16 md:pb-12">
        <span className="data-label text-[10px] sm:text-xs font-semibold tracking-widest text-muted font-mono uppercase">
          COLLEGE EXPLORER
        </span>
        <h1 className="display-heading text-3xl sm:text-4xl lg:text-5xl font-normal leading-tight text-ink mt-3">
          Explore engineering routes.
        </h1>
        <p className="text-sm sm:text-base text-muted leading-relaxed mt-3 max-w-xl">
          Search and filter verified DTE MP engineering options across Madhya Pradesh.
        </p>
      </div>

      {/* Explorer Body */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 pb-24">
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
    </main>
  );
}
