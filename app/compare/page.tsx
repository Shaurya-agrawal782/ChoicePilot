import type { Metadata } from "next";
import Link from "next/link";
import { Category, BranchCode, DomicileQuota, SeatPool } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import PageIntroBand from "@/components/PageIntroBand";
import PlanningFooter from "@/components/PlanningFooter";
import ScoreBar from "@/components/ui/ScoreBar";
import { formatFee } from "@/lib/formatters";
import {
  BAND_CONFIG,
  CONFIDENCE_BADGE_MAP,
  PRIORITY_OPTIONS,
  RANK_TYPE_LABELS,
  TYPE_LABELS,
} from "@/lib/constants";
import {
  describeCutoffPoolNotice,
  findComparePrograms,
  toCutoffPoints,
  V1_POOL_NOTICE,
  V1_QUOTA,
  V1_SEAT_POOL,
  type ProgramWithV1Cutoff,
} from "@/lib/queries/v1-cutoffs";
import {
  calculateMatch,
  type ProgrammeForScoring,
  type Priority,
  type Recommendation,
} from "@/lib/recommendation-engine/calculate-match";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Compare Routes — ChoicePilot",
  description:
    "Review fees, historical closing ranks and placement disclosures side by side.",
};

const VALID_PRIORITIES = new Set<string>(PRIORITY_OPTIONS.map((p) => p.value));
const VALID_BRANCHES = new Set<string>(Object.values(BranchCode));
const VALID_CATEGORIES = new Set<string>(Object.values(Category));
const VALID_QUOTAS = new Set<string>(Object.values(DomicileQuota));
const VALID_POOLS = new Set<string>(Object.values(SeatPool));

function buildRemoveUrl(
  allIds: string[],
  removeId: string,
  currentParams: Record<string, string | undefined>,
  fallbackUrl: string
): string {
  const remaining = allIds.filter((id) => id !== removeId);
  if (remaining.length < 2) return fallbackUrl;
  const sp = new URLSearchParams();
  sp.set("programs", remaining.join(","));
  for (const [k, v] of Object.entries(currentParams)) {
    if (k !== "programs" && v) sp.set(k, v);
  }
  return `/compare?${sp.toString()}`;
}

function CompareEmptyState({
  backUrl,
  title,
  message,
  ctaLabel,
}: {
  backUrl: string;
  title: string;
  message: string;
  ctaLabel: string;
}) {
  return (
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <WorkspaceHeader active="compare" />
      <PageIntroBand
        eyebrow="COMPARE / ROUTE MATRIX"
        title="Compare the trade-offs."
        subtitle="Review fees, historical closing ranks and placement disclosures side by side."
      />

      <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-10">
        <div className="bg-surface border border-border rounded-[16px] p-8 sm:p-12 text-center max-w-xl mx-auto">
          <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary mb-2">
            ROUTE COMPARISON
          </p>
          <h2 className="display-heading text-[26px] tracking-[-0.02em] text-ink">
            {title}
          </h2>
          <p className="text-[14px] text-muted mt-2 leading-relaxed">{message}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={backUrl}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[13px] font-semibold transition-colors"
            >
              {ctaLabel}
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-[9px] border border-border bg-surface hover:bg-tint text-ink text-[13px] font-semibold transition-colors"
            >
              Open my list
            </Link>
          </div>
        </div>
      </div>

      <PlanningFooter />
    </main>
  );
}

interface CompareColumn {
  id: string;
  collegeName: string;
  collegeSlug: string;
  branchCode: string;
  city: string;
  type: string;
  annualFee: number | null;
  averagePackage: number | null;
  highestPackage: number | null;
  placementYear: string | null;
  closingRank: number | null;
  referenceText: string;
  confidence: string | null;
  removeHref: string;
  rec?: Recommendation;
}

function CompareMatrix({
  eyebrowNote,
  subNote,
  addHref,
  columns,
  poolNotice,
}: {
  eyebrowNote: string;
  subNote: string;
  addHref: string;
  columns: CompareColumn[];
  poolNotice: string;
}) {
  const colCountClass =
    columns.length === 3
      ? "grid-cols-[170px_repeat(3,minmax(210px,1fr))]"
      : "grid-cols-[180px_repeat(2,minmax(220px,1fr))]";

  const rows: ReadonlyArray<{
    label: string;
    render: (c: CompareColumn) => React.ReactNode;
  }> = [
    {
      label: "Annual tuition",
      render: (c) => (
        <span className="data-label text-[15px] font-mono font-medium text-ink tabular-nums">
          {c.annualFee !== null ? formatFee(c.annualFee) : "Unavailable"}
        </span>
      ),
    },
    {
      label: "Estimated 4-year tuition",
      render: (c) => (
        <span className="data-label text-[15px] font-mono font-medium text-ink tabular-nums">
          {c.annualFee !== null ? `≈ ${formatFee(c.annualFee * 4)}` : "Unavailable"}
        </span>
      ),
    },
    {
      label: "Avg / median package",
      render: (c) => (
        <span className="data-label text-[15px] font-mono font-medium text-ink tabular-nums">
          {c.averagePackage !== null
            ? `₹${c.averagePackage.toFixed(1)}L`
            : "Unavailable"}
        </span>
      ),
    },
    {
      label: "Highest package",
      render: (c) => (
        <span className="text-[14px] font-semibold text-ink">
          {c.highestPackage !== null
            ? `₹${c.highestPackage.toFixed(1)}L`
            : "Unavailable"}
        </span>
      ),
    },
    {
      label: "Historical closing rank",
      render: (c) => (
        <div>
          <span className="data-label text-[14px] font-mono font-medium text-ink tabular-nums">
            {c.closingRank !== null
              ? c.closingRank.toLocaleString("en-IN")
              : "Not supplied"}
          </span>
          {c.closingRank !== null && (
            <p className="text-[11px] text-muted mt-0.5">{c.referenceText}</p>
          )}
        </div>
      ),
    },
    {
      label: "Placement disclosure",
      render: (c) => (
        <span className="text-[13px] font-semibold text-ink">
          {c.placementYear
            ? `Reported (${c.placementYear})`
            : c.averagePackage !== null || c.highestPackage !== null
              ? "Reported disclosure"
              : "Unavailable"}
        </span>
      ),
    },
  ];

  const hasScored = columns.some((c) => Boolean(c.rec));

  return (
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <WorkspaceHeader active="compare" />
      <PageIntroBand
        eyebrow="COMPARE / ROUTE MATRIX"
        title="Compare the trade-offs."
        subtitle="Review fees, historical closing ranks and placement disclosures side by side."
      />

      <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-10 flex flex-col gap-5">
        <div className="bg-surface border border-border rounded-[16px] p-5 sm:p-6">
          {/* Card top bar */}
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                {eyebrowNote}
              </p>
              <p className="text-[12px] text-muted mt-0.5">{subNote}</p>
            </div>
            <Link
              href={addHref}
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors whitespace-nowrap"
            >
              + Add a route
            </Link>
          </div>

          {/* Scrollable Matrix */}
          <div className="overflow-x-auto -mx-2 px-2">
            <div className="min-w-[640px]">
              {/* Column Headers */}
              <div className={`grid ${colCountClass} gap-3 mb-2`}>
                <div />
                {columns.map((col) => {
                  const band = col.rec ? BAND_CONFIG[col.rec.chanceBand] : null;
                  const conf = col.confidence
                    ? CONFIDENCE_BADGE_MAP[col.confidence]
                    : null;
                  return (
                    <div
                      key={col.id}
                      className="bg-tint rounded-[14px] p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                            {TYPE_LABELS[col.type] ?? col.type}
                          </span>
                          {band ? (
                            <span
                              className={`inline-flex items-center px-1.5 py-0.5 rounded-[5px] border data-label text-[8px] font-mono font-medium uppercase ${band.bgClass} ${band.textClass} ${band.borderClass}`}
                            >
                              {band.label}
                            </span>
                          ) : (
                            conf && (
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded-[5px] data-label text-[8px] font-mono font-medium uppercase ${conf.className}`}
                              >
                                {conf.label}
                              </span>
                            )
                          )}
                        </div>
                        <h2 className="display-heading text-[20px] leading-tight tracking-[-0.02em] text-ink">
                          <Link
                            href={`/colleges/${col.collegeSlug}`}
                            className="hover:text-primary transition-colors"
                          >
                            {col.collegeName}
                          </Link>
                        </h2>
                        <p className="text-[12px] text-muted mt-0.5">
                          {col.branchCode} · {col.city}
                        </p>
                      </div>

                      <div>
                        <Link
                          href={col.removeHref}
                          prefetch={false}
                          className="inline-flex items-center justify-center px-3 py-1.5 rounded-[8px] bg-surface border border-border text-[11px] font-semibold text-ink hover:bg-paper transition-colors"
                        >
                          Remove
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Match score row (Predictor mode only) */}
              {hasScored && (
                <div
                  className={`grid ${colCountClass} gap-3 py-4 border-b border-border/80 items-start`}
                >
                  <div className="text-[12px] font-medium text-muted pt-1">
                    Match score / 100
                  </div>
                  {columns.map((col) => (
                    <div key={col.id} className="px-1">
                      {col.rec ? (
                        <div>
                          <p className="data-label text-[22px] font-mono font-medium text-ink leading-none tabular-nums mb-3">
                            {col.rec.finalScore}
                            <span className="text-muted text-[13px]"> / 100</span>
                          </p>
                          <div className="flex flex-col gap-1.5">
                            <ScoreBar
                              label="Rank fit"
                              value={col.rec.scoreBreakdown.cutoffFit}
                              max={col.rec.scoreWeights.cutoffFit}
                            />
                            <ScoreBar
                              label="Branch fit"
                              value={col.rec.scoreBreakdown.branchFit}
                              max={col.rec.scoreWeights.branchFit}
                            />
                            <ScoreBar
                              label="Fee fit"
                              value={col.rec.scoreBreakdown.budgetFit}
                              max={col.rec.scoreWeights.budgetFit}
                            />
                            <ScoreBar
                              label="City fit"
                              value={col.rec.scoreBreakdown.locationFit}
                              max={col.rec.scoreWeights.locationFit}
                            />
                            <ScoreBar
                              label="Placement"
                              value={col.rec.scoreBreakdown.placementFit}
                              max={col.rec.scoreWeights.placementFit}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-[13px] text-muted">—</span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Standard Matrix Rows */}
              {rows.map((row) => (
                <div
                  key={row.label}
                  className={`grid ${colCountClass} gap-3 py-3.5 border-b border-border/80 last:border-b-0 items-center`}
                >
                  <div className="text-[12px] font-medium text-muted">
                    {row.label}
                  </div>
                  {columns.map((col) => (
                    <div key={col.id} className="px-1">
                      {row.render(col)}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-muted mt-4">
            Four-year estimates assume the same annual tuition throughout and exclude living costs and fee changes.
          </p>
        </div>

        {/* Context Callout */}
        <div className="bg-tint border border-border rounded-[16px] px-5 py-4">
          <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
            READ THE NUMBERS IN CONTEXT
          </p>
          <p className="text-[13px] text-muted mt-1 leading-relaxed">
            Unavailable is not zero. Compare closing ranks only for the same year, round, category, quota and seat pool.{" "}
            {poolNotice}
          </p>
        </div>
      </div>

      <PlanningFooter />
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
    quota?: string;
    seatPool?: string;
    source?: string;
  }>;
}) {
  const rawParams = await searchParams;
  const {
    programs = "",
    rank = "",
    branches = "",
    city = "",
    maxFee = "",
    priority = "BALANCED",
    category = "GENERAL",
    quota = V1_QUOTA,
    seatPool = V1_SEAT_POOL,
    source = "",
  } = rawParams;

  const isFromDashboard = source === "dashboard";
  const quotaVal = VALID_QUOTAS.has(quota) ? (quota as DomicileQuota) : V1_QUOTA;
  const seatPoolVal = VALID_POOLS.has(seatPool) ? (seatPool as SeatPool) : V1_SEAT_POOL;
  const backParams = new URLSearchParams();
  if (rank) backParams.set("rank", rank);
  if (branches) backParams.set("branches", branches);
  if (city) backParams.set("city", city);
  if (maxFee) backParams.set("maxFee", maxFee);
  if (priority && VALID_PRIORITIES.has(priority)) backParams.set("priority", priority);
  if (category && VALID_CATEGORIES.has(category)) backParams.set("category", category);
  if (quotaVal !== V1_QUOTA) backParams.set("quota", quotaVal);
  if (seatPoolVal !== V1_SEAT_POOL) backParams.set("seatPool", seatPoolVal);
  const backQuery = backParams.toString();
  const backUrl = isFromDashboard
    ? "/dashboard"
    : backQuery
      ? `/predictor?${backQuery}`
      : "/predictor";

  const programIds = Array.from(new Set(programs.split(",").filter(Boolean)));

  if (programIds.length < 2 || programIds.length > 3) {
    return (
      <CompareEmptyState
        backUrl={backUrl}
        title="Select 2 to 3 routes."
        message={
          isFromDashboard
            ? "Select between 2 and 3 saved routes from your list to compare them side by side."
            : "Comparison requires selecting between 2 and 3 counselling routes from Predictor or your saved list."
        }
        ctaLabel={isFromDashboard ? "Back to my list" : "Go to Predictor"}
      />
    );
  }

  const categoryVal = VALID_CATEGORIES.has(category)
    ? (category as Category)
    : Category.GENERAL;

  const fetchedPrograms = await findComparePrograms(
    prisma,
    programIds,
    categoryVal,
    { quota: quotaVal, seatPool: seatPoolVal }
  );

  const orderedPrograms = programIds
    .map((id) => fetchedPrograms.find((p) => p.id === id))
    .filter((p): p is ProgramWithV1Cutoff => Boolean(p));

  const hasRankOrBranches = Boolean(rank.trim() || branches.trim());

  // Shortlist mode (from Dashboard or without predictor params)
  if (isFromDashboard || !hasRankOrBranches) {
    if (orderedPrograms.length < 2) {
      return (
        <CompareEmptyState
          backUrl={backUrl}
          title="Routes not found."
          message="Fewer than two selected programmes were found. Please return and choose again."
          ctaLabel={isFromDashboard ? "Back to my list" : "Go to Predictor"}
        />
      );
    }

    const columns: CompareColumn[] = orderedPrograms.map((p) => {
      const c = p.cutoffs[0] ?? null;
      return {
        id: p.id,
        collegeName: p.college.name,
        collegeSlug: p.college.slug,
        branchCode: p.branchCode,
        city: p.college.city,
        type: p.college.type,
        annualFee: p.annualFee,
        averagePackage: p.averagePackage,
        highestPackage: p.highestPackage,
        placementYear: p.placementYear ?? null,
        closingRank: c?.closingRank ?? null,
        referenceText: c
          ? `${c.year} R${c.round} · ${c.rankType ? (RANK_TYPE_LABELS[c.rankType] ?? c.rankType) : "CRL"}`
          : "",
        confidence: c?.source?.confidence ?? null,
        removeHref: buildRemoveUrl(programIds, p.id, rawParams, backUrl),
      };
    });

    return (
      <CompareMatrix
        eyebrowNote={`${columns.length} ROUTES / SHORTLIST COMPARISON`}
        subNote="Match scores are shown only when comparison starts from Predictor."
        addHref="/dashboard"
        columns={columns}
        poolNotice={V1_POOL_NOTICE}
      />
    );
  }

  // Scored Predictor comparison mode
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
      cutoffs: toCutoffPoints(p.cutoffs),
    }));

  if (forScoring.length < 2) {
    return (
      <CompareEmptyState
        backUrl={backUrl}
        title="Invalid routes."
        message="One or more of the selected routes could not be scored for this category. Please return to the predictor and choose again."
        ctaLabel="Back to Predictor"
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
        message="Comparison scores depend on your JEE Main rank and branch preferences. Please run Predictor first."
        ctaLabel="Back to Predictor"
      />
    );
  }

  const scoredResult = calculateMatch(forScoring, {
    rank: rankNum,
    preferredBranches,
    preferredCity: city || undefined,
    maxAnnualFee:
      !Number.isNaN(maxFeeNum) && maxFeeNum > 0 ? maxFeeNum : undefined,
    priority: priorityVal,
  });

  const allScored = [
    ...scoredResult.safe,
    ...scoredResult.target,
    ...scoredResult.dream,
  ];

  const columns: CompareColumn[] = orderedPrograms
    .map((p) => {
      const rec = allScored.find((r) => r.programmeId === p.id);
      if (!rec) return null;
      return {
        id: p.id,
        collegeName: p.college.name,
        collegeSlug: p.college.slug,
        branchCode: p.branchCode,
        city: p.college.city,
        type: p.college.type,
        annualFee: p.annualFee,
        averagePackage: p.averagePackage,
        highestPackage: p.highestPackage,
        placementYear: p.placementYear ?? null,
        closingRank: rec.closingRank,
        referenceText: `${rec.referenceYear ?? "—"} R${rec.referenceRound ?? 1} · ${RANK_TYPE_LABELS[rec.rankType] ?? rec.rankType}`,
        confidence: rec.sourceConfidence,
        removeHref: buildRemoveUrl(programIds, p.id, rawParams, backUrl),
        rec,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  if (columns.length < 2) {
    return (
      <CompareEmptyState
        backUrl={backUrl}
        title="Routes out of range."
        message="Fewer than two selected routes fall within the historical Safe, Target or Dream bands for this rank."
        ctaLabel="Back to Predictor"
      />
    );
  }

  return (
    <CompareMatrix
      eyebrowNote={`${columns.length} ROUTES / FROM PREDICTOR · RANK ${rankNum.toLocaleString("en-IN")}`}
      subNote="Match scores reflect your chosen priority weighting and stay separate from admission bands."
      addHref={backUrl}
      columns={columns}
      poolNotice={describeCutoffPoolNotice(quotaVal, seatPoolVal)}
    />
  );
}
