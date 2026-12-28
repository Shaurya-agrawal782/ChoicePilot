import type { Metadata } from "next";
import Link from "next/link";
import { Category, BranchCode } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import ScoreBar from "@/components/ui/ScoreBar";
import { formatFee } from "@/lib/formatters";
import { BAND_CONFIG, PRIORITY_OPTIONS } from "@/lib/constants";
import { findComparePrograms, V1_POOL_NOTICE } from "@/lib/queries/v1-cutoffs";
import {
  calculateMatch,
  type ProgrammeForScoring,
  type Priority,
} from "@/lib/recommendation-engine/calculate-match";

export const metadata: Metadata = {
  title: "Compare Counselling Routes — ChoicePilot",
  description: "Compare your strongest engineering counselling routes side-by-side.",
};

const VALID_PRIORITIES = new Set<string>(PRIORITY_OPTIONS.map((p) => p.value));
const VALID_BRANCHES = new Set<string>(Object.values(BranchCode));
const VALID_CATEGORIES = new Set<string>(Object.values(Category));

function CompareEmptyState({
  backUrl,
  title,
  message,
}: {
  backUrl: string;
  title: string;
  message: string;
}) {
  return (
    <main className="min-h-screen bg-paper text-ink pb-24">
      <WorkspaceHeader backHref={backUrl} backLabel="← Back to Predictor" />

      <div className="max-w-xl mx-auto px-6 pt-24 text-center">
        <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-muted uppercase block mb-3">
          ROUTE COMPARISON
        </span>
        <h1 className="display-heading text-3xl sm:text-4xl font-normal leading-tight text-ink mb-4">
          {title}
        </h1>
        <p className="text-sm text-muted mb-8 leading-relaxed">{message}</p>
        <Link
          href={backUrl}
          className="inline-flex items-center justify-center px-6 py-2.5 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/95 rounded-full transition-colors"
        >
          Back to Predictor
        </Link>
      </div>
    </main>
  );
}

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{
    programs?: string;
    rank?: string;
    branches?: string;
    city?: string;
    maxFee?: string;
    priority?: string;
    category?: string;
  }>;
}) {
  const {
    programs = "",
    rank = "",
    branches = "",
    city = "",
    maxFee = "",
    priority = "BALANCED",
    category = "GENERAL",
  } = await searchParams;

  const backParams = new URLSearchParams();
  if (rank) backParams.set("rank", rank);
  if (branches) backParams.set("branches", branches);
  if (city) backParams.set("city", city);
  if (maxFee) backParams.set("maxFee", maxFee);
  if (priority && VALID_PRIORITIES.has(priority)) backParams.set("priority", priority);
  if (category && VALID_CATEGORIES.has(category)) backParams.set("category", category);
  const backQuery = backParams.toString();
  const backUrl = backQuery ? `/predictor?${backQuery}` : "/predictor";

  const programIds = Array.from(new Set(programs.split(",").filter(Boolean)));

  if (programIds.length < 2 || programIds.length > 3) {
    return (
      <CompareEmptyState
        backUrl={backUrl}
        title="Compare your strongest options."
        message="Comparison requires selecting between 2 and 3 counselling routes. Please go back to the predictor and select your preferences first."
      />
    );
  }

  const categoryVal = VALID_CATEGORIES.has(category)
    ? (category as Category)
    : Category.GENERAL;

  const fetchedPrograms = await findComparePrograms(
    prisma,
    programIds,
    categoryVal
  );

  // Preserve requested program order
  const orderedPrograms = programIds
    .map((id) => fetchedPrograms.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const forScoring: ProgrammeForScoring[] = orderedPrograms
    .filter((p) => p.cutoffs.length > 0)
    .map((p) => ({
      id: p.id,
      branchCode: p.branchCode,
      branchName: p.branchName,
      degree: p.degree,
      annualFee: p.annualFee,
      averagePackage: p.averagePackage,
      college: {
        id: p.college.id,
        name: p.college.name,
        slug: p.college.slug,
        city: p.college.city,
        state: p.college.state,
        type: p.college.type,
      },
      closingRank: p.cutoffs[0].closingRank,
      sourceConfidence: p.cutoffs[0].source?.confidence ?? null,
    }));

  if (forScoring.length < 2) {
    return (
      <CompareEmptyState
        backUrl={backUrl}
        title="Invalid routes."
        message="One or more of the selected routes could not be found or scored for the selected category. Please return to the predictor and choose again."
      />
    );
  }

  const rankNum = parseInt(rank, 10);
  const preferredBranches = branches
    .split(",")
    .filter((b): b is BranchCode => VALID_BRANCHES.has(b));
  const priorityVal = VALID_PRIORITIES.has(priority)
    ? (priority as Priority)
    : "BALANCED";
  const maxFeeNum = maxFee ? parseInt(maxFee, 10) : NaN;

  if (Number.isNaN(rankNum) || rankNum <= 0 || preferredBranches.length === 0) {
    return (
      <CompareEmptyState
        backUrl={backUrl}
        title="Predictor inputs required."
        message="Comparison scores depend on your JEE Main rank and branch preferences. Please generate recommendations in the predictor first."
      />
    );
  }

  const scoredResult = calculateMatch(forScoring, {
    rank: rankNum,
    preferredBranches,
    preferredCity: city || undefined,
    maxAnnualFee: !Number.isNaN(maxFeeNum) && maxFeeNum > 0 ? maxFeeNum : undefined,
    priority: priorityVal,
  });

  const allScored = [
    ...scoredResult.safe,
    ...scoredResult.target,
    ...scoredResult.dream,
  ];

  const compared = forScoring
    .map((fs) => allScored.find((r) => r.programmeId === fs.id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  if (compared.length < 2) {
    return (
      <CompareEmptyState
        backUrl={backUrl}
        title="Routes out of range."
        message="Fewer than two selected routes matched your current rank, branch, and budget filters. Please return to the predictor and select eligible routes."
      />
    );
  }

  let highestScoreRoute = compared[0];
  for (const r of compared) {
    if (r.finalScore > highestScoreRoute.finalScore) {
      highestScoreRoute = r;
    }
  }

  let lowestTuitionRoute: (typeof compared)[number] | null = null;
  for (const r of compared) {
    if (r.annualFee !== null) {
      if (
        !lowestTuitionRoute ||
        r.annualFee < (lowestTuitionRoute.annualFee ?? Infinity)
      ) {
        lowestTuitionRoute = r;
      }
    }
  }

  let highestPlacementRoute: (typeof compared)[number] | null = null;
  for (const r of compared) {
    if (r.averagePackage !== null) {
      if (
        !highestPlacementRoute ||
        r.averagePackage > (highestPlacementRoute.averagePackage ?? -Infinity)
      ) {
        highestPlacementRoute = r;
      }
    }
  }

  return (
    <main className="min-h-screen bg-paper text-ink pb-24">
      <WorkspaceHeader backHref={backUrl} backLabel="← Back to Predictor" />

      {/* Hero Header */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 pt-12 pb-10">
        <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-muted uppercase block mb-2">
          ROUTE COMPARISON
        </span>
        <h1 className="display-heading text-3xl sm:text-4xl lg:text-5xl font-normal leading-tight text-ink mb-3">
          Compare your strongest options.
        </h1>
        <p className="text-sm sm:text-base text-muted max-w-2xl leading-relaxed">
          Understand the trade-offs before placing a route in your counselling plan.
        </p>
        <div className="mt-5 flex items-start gap-2.5 bg-border/30 border border-border rounded-lg px-4 py-3 max-w-2xl">
          <span className="text-muted shrink-0 mt-px">⚠</span>
          <p className="data-label text-[10px] sm:text-xs font-mono text-muted leading-relaxed">
            {V1_POOL_NOTICE}
          </p>
        </div>
      </div>

      {/* Comparison Grid */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 mb-12">
        <div
          className={`grid grid-cols-1 gap-6 ${
            compared.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2"
          }`}
        >
          {compared.map((rec) => {
            const band = BAND_CONFIG[rec.chanceBand];
            return (
              <div
                key={rec.programmeId}
                className="bg-surface border border-border rounded-2xl p-6 shadow-sm flex flex-col justify-between"
              >
                <div>
                  {/* Badge */}
                  <div className="mb-4">
                    <span
                      className={`data-label text-[9px] font-mono font-bold tracking-widest px-2.5 py-0.5 rounded border uppercase ${band.textClass} ${band.bgClass} ${band.borderClass}`}
                    >
                      {band.label}
                    </span>
                  </div>

                  {/* College Name & details */}
                  <Link
                    href={`/colleges/${rec.college.slug}`}
                    className="text-lg font-semibold text-ink hover:text-primary transition-colors leading-tight block mb-1"
                  >
                    {rec.college.name}
                  </Link>
                  <p className="data-label text-xs font-mono text-muted mb-0.5">
                    {rec.programmeName} · {rec.degree}
                  </p>
                  <p className="data-label text-[10px] font-mono text-muted/70 mb-6">
                    {rec.college.city}, {rec.college.state}
                  </p>

                  {/* Key Metrics block */}
                  <div className="grid grid-cols-2 gap-4 py-4 border-t border-b border-border/50 mb-6">
                    <div>
                      <div className={`data-label text-xl font-mono font-bold ${band.textClass}`}>
                        {rec.finalScore}
                        <span className="text-muted text-xs font-normal">/100</span>
                      </div>
                      <div className="data-label text-[8px] font-mono text-muted uppercase tracking-wider mt-0.5">
                        Match Score
                      </div>
                    </div>

                    <div>
                      <div className="data-label text-sm font-mono font-semibold text-ink">
                        {rec.closingRank.toLocaleString("en-IN")}
                      </div>
                      <div className="data-label text-[8px] font-mono text-muted uppercase tracking-wider mt-0.5">
                        Closing Rank
                      </div>
                    </div>

                    <div>
                      <div className="data-label text-sm font-mono font-semibold text-ink">
                        {rec.annualFee !== null ? formatFee(rec.annualFee) : "—"}
                      </div>
                      <div className="data-label text-[8px] font-mono text-muted uppercase tracking-wider mt-0.5">
                        Annual Fee
                      </div>
                    </div>

                    <div>
                      <div className="data-label text-sm font-mono font-semibold text-ink">
                        {rec.annualFee !== null ? formatFee(rec.annualFee * 4) : "—"}
                      </div>
                      <div className="data-label text-[8px] font-mono text-muted uppercase tracking-wider mt-0.5">
                        Est. 4-Yr Tuition
                      </div>
                    </div>

                    <div className="col-span-2">
                      <div className="data-label text-sm font-mono font-semibold text-safe">
                        {rec.averagePackage !== null ? `₹${rec.averagePackage.toFixed(1)}L` : "—"}
                      </div>
                      <div className="data-label text-[8px] font-mono text-muted uppercase tracking-wider mt-0.5">
                        Average Package
                      </div>
                    </div>
                  </div>

                  {/* Score Breakdown */}
                  <div>
                    <span className="data-label text-[9px] font-mono font-semibold uppercase tracking-widest text-muted block mb-3">
                      Score Breakdown
                    </span>
                    <div className="flex flex-col gap-1.5">
                      <ScoreBar label="Cutoff" value={rec.scoreBreakdown.cutoffFit} max={35} />
                      <ScoreBar label="Branch" value={rec.scoreBreakdown.branchFit} max={25} />
                      <ScoreBar label="Budget" value={rec.scoreBreakdown.budgetFit} max={15} />
                      <ScoreBar label="Location" value={rec.scoreBreakdown.locationFit} max={10} />
                      <ScoreBar label="Placement" value={rec.scoreBreakdown.placementFit} max={10} />
                      <ScoreBar label="Source" value={rec.scoreBreakdown.sourceTrust} max={5} />
                      {rec.scoreBreakdown.priorityBonus > 0 && (
                        <ScoreBar label="Priority" value={rec.scoreBreakdown.priorityBonus} max={5} />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Summary/Highlights Panel */}
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8">
          <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-muted uppercase block mb-6">
            HIGHLIGHTS SUMMARY
          </span>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <span className="data-label text-[9px] font-mono text-muted uppercase tracking-wider block mb-1">
                Highest Match Score
              </span>
              <p className="text-base font-semibold text-ink leading-tight">
                {highestScoreRoute.college.name}
              </p>
              <p className="data-label text-[11px] font-mono text-primary mt-1">
                {highestScoreRoute.programmeName} · Match Score: {highestScoreRoute.finalScore}
              </p>
            </div>

            <div>
              <span className="data-label text-[9px] font-mono text-muted uppercase tracking-wider block mb-1">
                Lowest Four-Year Tuition
              </span>
              {lowestTuitionRoute ? (
                <>
                  <p className="text-base font-semibold text-ink leading-tight">
                    {lowestTuitionRoute.college.name}
                  </p>
                  <p className="data-label text-[11px] font-mono text-safe mt-1">
                    {lowestTuitionRoute.programmeName} · Est: {formatFee((lowestTuitionRoute.annualFee ?? 0) * 4)}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted">Tuition details unavailable.</p>
              )}
            </div>

            <div>
              <span className="data-label text-[9px] font-mono text-muted uppercase tracking-wider block mb-1">
                Strongest Placement Indicator
              </span>
              {highestPlacementRoute ? (
                <>
                  <p className="text-base font-semibold text-ink leading-tight">
                    {highestPlacementRoute.college.name}
                  </p>
                  <p className="data-label text-[11px] font-mono text-safe mt-1">
                    {highestPlacementRoute.programmeName} · Avg: ₹{(highestPlacementRoute.averagePackage ?? 0).toFixed(1)}L
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted">Placement details unavailable.</p>
              )}
            </div>
          </div>

          <div className="border-t border-border/50 pt-5 mt-6">
            <p className="data-label text-[10px] font-mono text-muted/70 leading-relaxed">
              Based on available demo data and your selected preferences. Historical performance does not guarantee future results. ChoicePilot does not claim any route is objectively superior.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
