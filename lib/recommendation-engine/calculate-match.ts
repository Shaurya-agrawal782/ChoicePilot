import type {
  BranchCode,
  ConfidenceLevel,
  DomicileQuota,
  RankType,
  SeatPool,
} from "@prisma/client";

// ── Public types ──────────────────────────────────────────────────────────────

export type Priority = "BALANCED" | "PLACEMENTS" | "LOW_FEES" | "BRANCH_FIRST";
export type ChanceBand = "SAFE" | "TARGET" | "DREAM";

export interface CutoffPoint {
  year: number;
  round: number;
  closingRank: number;
  openingRank?: number | null;
  quota?: DomicileQuota;
  seatPool?: SeatPool;
  rankType?: RankType;
  sourceConfidence?: ConfidenceLevel | null;
  sourceTitle?: string | null;
  sourceUrl?: string | null;
}

export interface ProgrammeForScoring {
  id: string;
  branchCode: BranchCode;
  branchName: string;
  degree: string;
  annualFee: number | null;
  averagePackage: number | null;
  college: {
    id: string;
    name: string;
    slug: string;
    city: string;
    state: string;
    type: string;
  };
  /** Historical cutoffs (preferred multi-year/multi-round input) */
  cutoffs?: CutoffPoint[];
  /** Legacy single-cutoff fallback used by isolated tests */
  closingRank?: number;
  sourceConfidence?: ConfidenceLevel | null;
  rankType?: RankType;
  referenceYear?: number;
  referenceRound?: number;
}

export interface BandThresholds {
  /** Rank <= safeFactor * closingRank classifies as SAFE (empirically calibrated to 0.80) */
  safeFactor: number;
  /** Rank <= dreamFactor * closingRank (above closingRank) classifies as DREAM (default 1.25) */
  dreamFactor: number;
}

export const DEFAULT_BAND_THRESHOLDS: BandThresholds = {
  safeFactor: 0.80,
  dreamFactor: 1.25,
};

export interface MatchInput {
  rank: number;
  preferredBranches: BranchCode[];
  preferredCity?: string;
  maxAnnualFee?: number;
  priority: Priority;
  thresholds?: Partial<BandThresholds>;
}

export interface ScoreBreakdown {
  cutoffFit: number;
  branchFit: number;
  budgetFit: number;
  locationFit: number;
  placementFit: number;
}

export const PRIORITY_WEIGHTS: Record<Priority, ScoreBreakdown> = {
  BALANCED: {
    cutoffFit: 40,
    branchFit: 25,
    budgetFit: 15,
    locationFit: 10,
    placementFit: 10,
  },
  PLACEMENTS: {
    cutoffFit: 35,
    branchFit: 20,
    budgetFit: 15,
    locationFit: 10,
    placementFit: 20,
  },
  LOW_FEES: {
    cutoffFit: 35,
    branchFit: 20,
    budgetFit: 25,
    locationFit: 10,
    placementFit: 10,
  },
  BRANCH_FIRST: {
    cutoffFit: 35,
    branchFit: 35,
    budgetFit: 12,
    locationFit: 8,
    placementFit: 10,
  },
};

export interface Recommendation {
  programmeId: string;
  programmeName: string;
  degree: string;
  branchCode: string;
  college: {
    id: string;
    name: string;
    slug: string;
    city: string;
    state: string;
    type: string;
  };
  chanceBand: ChanceBand;
  /** True 0..100 score — exact sum of scoreBreakdown against PRIORITY_WEIGHTS */
  finalScore: number;
  scoreBreakdown: ScoreBreakdown;
  scoreWeights: ScoreBreakdown;
  annualFee: number | null;
  averagePackage: number | null;
  closingRank: number;
  referenceYear: number | null;
  referenceRound: number | null;
  rankType: RankType;
  quota: DomicileQuota | null;
  seatPool: SeatPool | null;
  sourceConfidence: ConfidenceLevel | null;
  sourceTitle: string | null;
  sourceUrl: string | null;
  cutoffHistory: Array<{
    year: number;
    round: number;
    closingRank: number;
    rankType: RankType;
  }>;
  reasons: string[];
  warnings: string[];
}

export interface MatchResult {
  dream: Recommendation[];
  target: Recommendation[];
  safe: Recommendation[];
}

export interface CutoffSnapshot {
  closingRank: number;
  referenceYear: number | null;
  referenceRound: number | null;
  rankType: RankType;
  quota: DomicileQuota | null;
  seatPool: SeatPool | null;
  sourceConfidence: ConfidenceLevel | null;
  sourceTitle: string | null;
  sourceUrl: string | null;
  cutoffHistory: Array<{
    year: number;
    round: number;
    closingRank: number;
    rankType: RankType;
  }>;
  volatilityWarnings: string[];
}

// ── Multi-year / Multi-round Snapshot Selection ───────────────────────────────

/**
 * Select the primary cutoff anchor (latest cycle's Round 1, or earliest round in
 * the latest cycle if Round 1 is absent) and compute intra-year round swing and
 * year-over-year tightening warnings across the supplied cutoff history.
 */
export function selectEffectiveCutoffSnapshot(
  prog: ProgrammeForScoring
): CutoffSnapshot | null {
  const cutoffs = prog.cutoffs ?? [];

  if (cutoffs.length === 0) {
    if (typeof prog.closingRank !== "number" || prog.closingRank <= 0) {
      return null;
    }
    return {
      closingRank: prog.closingRank,
      referenceYear: prog.referenceYear ?? null,
      referenceRound: prog.referenceRound ?? null,
      rankType: prog.rankType ?? "CRL",
      quota: null,
      seatPool: null,
      sourceConfidence: prog.sourceConfidence ?? null,
      sourceTitle: null,
      sourceUrl: null,
      cutoffHistory: [],
      volatilityWarnings: [],
    };
  }

  // Sort ascending within year by round, with most recent years first
  const sorted = [...cutoffs].sort((a, b) => {
    if (b.year !== a.year) return b.year - a.year;
    return a.round - b.round;
  });

  const latestYear = sorted[0].year;
  const latestYearCutoffs = sorted.filter((c) => c.year === latestYear);
  const anchor =
    latestYearCutoffs.find((c) => c.round === 1) ?? latestYearCutoffs[0];
  const latestRoundEntry = latestYearCutoffs[latestYearCutoffs.length - 1];

  const volatilityWarnings: string[] = [];

  // Intra-year round volatility (e.g., R1 vs R2)
  if (
    latestRoundEntry &&
    latestRoundEntry.round !== anchor.round &&
    anchor.closingRank > 0
  ) {
    const swingRatio =
      Math.abs(latestRoundEntry.closingRank - anchor.closingRank) /
      anchor.closingRank;
    if (swingRatio >= 0.2) {
      const pct = Math.round(swingRatio * 100);
      volatilityWarnings.push(
        `Intra-year swing in ${latestYear}: Round ${anchor.round} (${anchor.closingRank.toLocaleString("en-IN")}) vs Round ${latestRoundEntry.round} (${latestRoundEntry.closingRank.toLocaleString("en-IN")}) shifted ${pct}%.`
      );
    }
  }

  // Year-over-year tightening check against the immediately preceding available year
  const prevYearEntry = sorted.find((c) => c.year < latestYear);
  if (prevYearEntry) {
    const sameRoundPrev =
      sorted.find(
        (c) => c.year === prevYearEntry.year && c.round === anchor.round
      ) ?? prevYearEntry;

    if (sameRoundPrev.closingRank > 0) {
      const yoyChange =
        (anchor.closingRank - sameRoundPrev.closingRank) /
        sameRoundPrev.closingRank;
      if (yoyChange <= -0.15) {
        const tightenPct = Math.round(Math.abs(yoyChange) * 100);
        volatilityWarnings.push(
          `Cutoff tightened ${tightenPct}% vs ${sameRoundPrev.year} (${sameRoundPrev.closingRank.toLocaleString("en-IN")} → ${anchor.closingRank.toLocaleString("en-IN")}).`
        );
      }
    }
  }

  return {
    closingRank: anchor.closingRank,
    referenceYear: anchor.year,
    referenceRound: anchor.round,
    rankType: anchor.rankType ?? prog.rankType ?? "CRL",
    quota: anchor.quota ?? null,
    seatPool: anchor.seatPool ?? null,
    sourceConfidence: anchor.sourceConfidence ?? prog.sourceConfidence ?? null,
    sourceTitle: anchor.sourceTitle ?? null,
    sourceUrl: anchor.sourceUrl ?? null,
    cutoffHistory: sorted.slice(0, 6).map((c) => ({
      year: c.year,
      round: c.round,
      closingRank: c.closingRank,
      rankType: c.rankType ?? "CRL",
    })),
    volatilityWarnings,
  };
}

// ── Chance band & component scoring ───────────────────────────────────────────

/**
 * Classify a student's rank relative to the historical closing rank.
 * Returns null when the rank exceeds `dreamFactor * closingRank`.
 */
export function getChanceBand(
  rank: number,
  closingRank: number,
  thresholds: BandThresholds = DEFAULT_BAND_THRESHOLDS
): ChanceBand | null {
  const safeThreshold = Math.floor(closingRank * thresholds.safeFactor);
  const dreamLimit = Math.ceil(closingRank * thresholds.dreamFactor);

  if (rank > dreamLimit) return null;
  if (rank > closingRank) return "DREAM";
  if (rank > safeThreshold) return "TARGET";
  return "SAFE";
}

function cutoffRatio(band: ChanceBand): number {
  return band === "SAFE" ? 1 : band === "TARGET" ? 0.8 : 0.5;
}

function branchRatio(index: number): number {
  return index === 0 ? 1 : index === 1 ? 0.8 : 0.6;
}

function placementRatio(avg: number | null): number {
  if (avg === null) return 0;
  if (avg >= 6) return 1;
  if (avg >= 4) return 0.7;
  return 0.4;
}

// ── Main function ─────────────────────────────────────────────────────────────

/**
 * Deterministically score eligible programmes on a strict 0–100 scale.
 * Priority rebalances weights within 100 without raw-sum overflow clamping,
 * and source confidence is exposed as provenance metadata rather than merit points.
 */
export function calculateMatch(
  programmes: ProgrammeForScoring[],
  input: MatchInput
): MatchResult {
  const { rank, preferredBranches, preferredCity, maxAnnualFee, priority } =
    input;
  const thresholds: BandThresholds = {
    safeFactor: input.thresholds?.safeFactor ?? DEFAULT_BAND_THRESHOLDS.safeFactor,
    dreamFactor:
      input.thresholds?.dreamFactor ?? DEFAULT_BAND_THRESHOLDS.dreamFactor,
  };
  const weights = PRIORITY_WEIGHTS[priority];
  const recommendations: Recommendation[] = [];

  for (const prog of programmes) {
    // ── Branch fit ──────────────────────────────────────────────────────────
    const branchIndex = preferredBranches.indexOf(prog.branchCode);
    if (branchIndex === -1) continue;

    // ── Historical cutoff snapshot & band ──────────────────────────────────
    const snapshot = selectEffectiveCutoffSnapshot(prog);
    if (!snapshot) continue;

    const band = getChanceBand(rank, snapshot.closingRank, thresholds);
    if (band === null) continue;

    const warnings: string[] = [...snapshot.volatilityWarnings];
    const reasons: string[] = [];

    // ── Cutoff Fit ──────────────────────────────────────────────────────────
    const cutoffFit = Math.round(cutoffRatio(band) * weights.cutoffFit);
    const refTag = snapshot.referenceYear
      ? ` (${snapshot.referenceYear}${snapshot.referenceRound ? ` R${snapshot.referenceRound}` : ""})`
      : "";

    if (band === "SAFE") {
      reasons.push(
        `Strong cutoff fit — your rank is well within the closing rank of ${snapshot.closingRank.toLocaleString("en-IN")}${refTag}`
      );
    } else if (band === "TARGET") {
      reasons.push(
        `On-target rank match — closing rank ${snapshot.closingRank.toLocaleString("en-IN")}${refTag}`
      );
    } else {
      reasons.push(
        `Reach-level match — closing rank ${snapshot.closingRank.toLocaleString("en-IN")}${refTag}`
      );
    }

    // ── Branch Fit ──────────────────────────────────────────────────────────
    const branchFit = Math.round(branchRatio(branchIndex) * weights.branchFit);
    const prefLabel =
      branchIndex === 0 ? "Top" : branchIndex === 1 ? "2nd" : "3rd";
    reasons.push(`${prefLabel} branch preference: ${prog.branchName}`);

    // ── Budget Fit (exclusions > 110% of maxAnnualFee) ──────────────────────
    let budgetFactorRatio: number;
    const hasMaxFee =
      maxAnnualFee !== undefined && maxAnnualFee !== null && maxAnnualFee > 0;

    if (!hasMaxFee || prog.annualFee === null) {
      if (priority === "LOW_FEES" && prog.annualFee !== null) {
        budgetFactorRatio =
          prog.annualFee <= 75_000
            ? 1
            : prog.annualFee <= 120_000
              ? 0.76
              : 0.56;
      } else {
        budgetFactorRatio = 10 / 15;
      }
    } else if (prog.annualFee <= maxAnnualFee) {
      if (priority === "LOW_FEES") {
        budgetFactorRatio = prog.annualFee <= 75_000 ? 1 : 0.88;
      } else {
        budgetFactorRatio = 1;
      }
      reasons.push(
        `Annual fee ₹${(prog.annualFee / 100000).toFixed(2)}L is within your budget`
      );
    } else if (prog.annualFee <= maxAnnualFee * 1.1) {
      budgetFactorRatio = 0.4;
      warnings.push(
        `Annual fee ₹${(prog.annualFee / 100000).toFixed(2)}L slightly exceeds your budget of ₹${(maxAnnualFee / 100000).toFixed(2)}L`
      );
    } else {
      continue;
    }
    const budgetFit = Math.round(budgetFactorRatio * weights.budgetFit);

    // ── Location Fit ────────────────────────────────────────────────────────
    let locRatio: number;
    if (!preferredCity || preferredCity.trim() === "") {
      locRatio = 0.7;
    } else if (prog.college.city.toLowerCase() === preferredCity.toLowerCase()) {
      locRatio = 1;
      reasons.push(`Located in your preferred city: ${prog.college.city}`);
    } else {
      locRatio = 0.4;
    }
    const locationFit = Math.round(locRatio * weights.locationFit);

    // ── Placement Fit ───────────────────────────────────────────────────────
    const placementFit = Math.round(
      placementRatio(prog.averagePackage) * weights.placementFit
    );
    if (prog.averagePackage !== null) {
      if (prog.averagePackage >= 6) {
        reasons.push(
          `Strong placements — avg/median package ₹${prog.averagePackage.toFixed(1)}L`
        );
      } else if (prog.averagePackage >= 4) {
        reasons.push(`Avg/median package ₹${prog.averagePackage.toFixed(1)}L`);
      }
    }

    const finalScore =
      cutoffFit + branchFit + budgetFit + locationFit + placementFit;

    recommendations.push({
      programmeId: prog.id,
      programmeName: prog.branchName,
      degree: prog.degree,
      branchCode: prog.branchCode,
      college: prog.college,
      chanceBand: band,
      finalScore,
      scoreBreakdown: {
        cutoffFit,
        branchFit,
        budgetFit,
        locationFit,
        placementFit,
      },
      scoreWeights: { ...weights },
      annualFee: prog.annualFee,
      averagePackage: prog.averagePackage,
      closingRank: snapshot.closingRank,
      referenceYear: snapshot.referenceYear,
      referenceRound: snapshot.referenceRound,
      rankType: snapshot.rankType,
      quota: snapshot.quota,
      seatPool: snapshot.seatPool,
      sourceConfidence: snapshot.sourceConfidence,
      sourceTitle: snapshot.sourceTitle,
      sourceUrl: snapshot.sourceUrl,
      cutoffHistory: snapshot.cutoffHistory,
      reasons,
      warnings,
    });
  }

  // Sort: score desc, then fee asc (nulls last)
  recommendations.sort((a, b) => {
    if (b.finalScore !== a.finalScore) return b.finalScore - a.finalScore;
    const fA = a.annualFee ?? Infinity;
    const fB = b.annualFee ?? Infinity;
    return fA - fB;
  });

  return {
    dream: recommendations.filter((r) => r.chanceBand === "DREAM"),
    target: recommendations.filter((r) => r.chanceBand === "TARGET"),
    safe: recommendations.filter((r) => r.chanceBand === "SAFE"),
  };
}
