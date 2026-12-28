import type {
  BranchCode,
  Category,
  DomicileQuota,
  RankType,
  SeatPool,
} from "@prisma/client";
import {
  calculateMatch,
  DEFAULT_BAND_THRESHOLDS,
  type BandThresholds,
  type ChanceBand,
  type ProgrammeForScoring,
} from "./calculate-match.ts";

export interface HistoricalCutoffPair {
  programId: string;
  collegeName: string;
  collegeSlug: string;
  city: string;
  state: string;
  collegeType: string;
  branchCode: BranchCode;
  branchName: string;
  degree: string;
  annualFee: number | null;
  averagePackage: number | null;
  category: Category;
  quota: DomicileQuota;
  seatPool: SeatPool;
  rankType: RankType;
  baseYear: number;
  baseRound: number;
  baseClosingRank: number;
  targetYear: number;
  targetRound: number;
  targetClosingRank: number;
}

export interface BacktestProgramSource {
  id: string;
  branchCode: BranchCode;
  branchName: string;
  degree: string;
  annualFee: number | null;
  averagePackage: number | null;
  college: {
    name: string;
    slug: string;
    city: string;
    state: string;
    type: string;
  };
  cutoffs: Array<{
    year: number;
    round: number;
    category: Category;
    quota: DomicileQuota;
    seatPool: SeatPool;
    rankType: RankType;
    closingRank: number;
  }>;
}

export interface BandBacktestStats {
  count: number;
  admittedCount: number;
  hitRatePct: number | null;
  falseOptimismPct: number | null;
}

export interface CategoryBacktestSummary {
  pairCount: number;
  safeHitRatePct: number | null;
  targetHitRatePct: number | null;
  dreamHitRatePct: number | null;
}

export interface BacktestReport {
  thresholds: BandThresholds;
  pairCount: number;
  sampleCount: number;
  meanYoyClosingShiftPct: number | null;
  byBand: Record<ChanceBand, BandBacktestStats>;
  byCategory: Partial<Record<Category, CategoryBacktestSummary>>;
  isMonotonic: boolean | null;
}

export interface BacktestOptions {
  thresholds?: BandThresholds;
  probeMultipliers?: readonly number[];
}

export const DEFAULT_PROBE_MULTIPLIERS = [
  0.5,
  0.65,
  0.78,
  0.85,
  0.92,
  0.98,
  1.05,
  1.15,
  1.24,
] as const;

/**
 * Align baseYear and targetYear cutoff anchors per programme + category + quota + seatPool + rankType.
 */
export function buildBacktestPairsFromPrograms(
  programs: readonly BacktestProgramSource[],
  baseYear: number,
  targetYear: number,
  targetRound: number | null = null
): HistoricalCutoffPair[] {
  const pairs: HistoricalCutoffPair[] = [];

  for (const prog of programs) {
    const buckets = new Map<
      string,
      {
        category: Category;
        quota: DomicileQuota;
        seatPool: SeatPool;
        rankType: RankType;
        base: BacktestProgramSource["cutoffs"];
        target: BacktestProgramSource["cutoffs"];
      }
    >();

    for (const c of prog.cutoffs) {
      if (c.year !== baseYear && c.year !== targetYear) continue;
      if (targetRound !== null && c.round !== targetRound) continue;

      const key = `${c.category}|${c.quota}|${c.seatPool}|${c.rankType}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          category: c.category,
          quota: c.quota,
          seatPool: c.seatPool,
          rankType: c.rankType,
          base: [],
          target: [],
        };
        buckets.set(key, bucket);
      }
      if (c.year === baseYear) bucket.base.push(c);
      if (c.year === targetYear) bucket.target.push(c);
    }

    for (const bucket of buckets.values()) {
      if (bucket.base.length === 0 || bucket.target.length === 0) continue;

      const baseSorted = [...bucket.base].sort((a, b) => a.round - b.round);
      const targetSorted = [...bucket.target].sort((a, b) => a.round - b.round);

      const baseAnchor = baseSorted.find((c) => c.round === 1) ?? baseSorted[0];
      const targetAnchor =
        targetSorted.find((c) => c.round === baseAnchor.round) ??
        targetSorted[0];

      pairs.push({
        programId: prog.id,
        collegeName: prog.college.name,
        collegeSlug: prog.college.slug,
        city: prog.college.city,
        state: prog.college.state,
        collegeType: prog.college.type,
        branchCode: prog.branchCode,
        branchName: prog.branchName,
        degree: prog.degree,
        annualFee: prog.annualFee,
        averagePackage: prog.averagePackage,
        category: bucket.category,
        quota: bucket.quota,
        seatPool: bucket.seatPool,
        rankType: bucket.rankType,
        baseYear,
        baseRound: baseAnchor.round,
        baseClosingRank: baseAnchor.closingRank,
        targetYear,
        targetRound: targetAnchor.round,
        targetClosingRank: targetAnchor.closingRank,
      });
    }
  }

  return pairs;
}

function pct(admitted: number, total: number): number | null {
  if (total === 0) return null;
  return Number(((admitted / total) * 100).toFixed(1));
}

function buildBandStats(admitted: number, count: number): BandBacktestStats {
  const hitRatePct = pct(admitted, count);
  return {
    count,
    admittedCount: admitted,
    hitRatePct,
    falseOptimismPct:
      hitRatePct === null ? null : Number((100 - hitRatePct).toFixed(1)),
  };
}

/**
 * Evaluate how accurately base-year SAFE/TARGET/DREAM classifications predicted
 * target-year eligibility (`probeRank <= targetClosingRank`) using calculateMatch.
 */
export function runCutoffBacktest(
  pairs: readonly HistoricalCutoffPair[],
  options: BacktestOptions = {}
): BacktestReport {
  const thresholds: BandThresholds = {
    safeFactor:
      options.thresholds?.safeFactor ?? DEFAULT_BAND_THRESHOLDS.safeFactor,
    dreamFactor:
      options.thresholds?.dreamFactor ?? DEFAULT_BAND_THRESHOLDS.dreamFactor,
  };
  const multipliers = options.probeMultipliers ?? DEFAULT_PROBE_MULTIPLIERS;

  const bandTotals: Record<ChanceBand, { count: number; admitted: number }> = {
    SAFE: { count: 0, admitted: 0 },
    TARGET: { count: 0, admitted: 0 },
    DREAM: { count: 0, admitted: 0 },
  };

  const catTotals = new Map<
    Category,
    {
      pairs: number;
      SAFE: { count: number; admitted: number };
      TARGET: { count: number; admitted: number };
      DREAM: { count: number; admitted: number };
    }
  >();

  let sampleCount = 0;
  let yoyShiftSum = 0;

  for (const pair of pairs) {
    if (pair.baseClosingRank <= 0 || pair.targetClosingRank <= 0) continue;

    yoyShiftSum +=
      ((pair.targetClosingRank - pair.baseClosingRank) / pair.baseClosingRank) *
      100;

    let catEntry = catTotals.get(pair.category);
    if (!catEntry) {
      catEntry = {
        pairs: 0,
        SAFE: { count: 0, admitted: 0 },
        TARGET: { count: 0, admitted: 0 },
        DREAM: { count: 0, admitted: 0 },
      };
      catTotals.set(pair.category, catEntry);
    }
    catEntry.pairs += 1;

    const scoringProg: ProgrammeForScoring = {
      id: pair.programId,
      branchCode: pair.branchCode,
      branchName: pair.branchName,
      degree: pair.degree,
      annualFee: pair.annualFee,
      averagePackage: pair.averagePackage,
      college: {
        id: pair.programId,
        name: pair.collegeName,
        slug: pair.collegeSlug,
        city: pair.city,
        state: pair.state,
        type: pair.collegeType,
      },
      cutoffs: [
        {
          year: pair.baseYear,
          round: pair.baseRound,
          closingRank: pair.baseClosingRank,
          quota: pair.quota,
          seatPool: pair.seatPool,
          rankType: pair.rankType,
        },
      ],
    };

    const seenRanks = new Set<number>();

    for (const m of multipliers) {
      const probeRank = Math.max(1, Math.round(pair.baseClosingRank * m));
      if (seenRanks.has(probeRank)) continue;
      seenRanks.add(probeRank);

      const res = calculateMatch([scoringProg], {
        rank: probeRank,
        preferredBranches: [pair.branchCode],
        priority: "BALANCED",
        thresholds,
      });

      const band: ChanceBand | null =
        res.safe.length > 0
          ? "SAFE"
          : res.target.length > 0
            ? "TARGET"
            : res.dream.length > 0
              ? "DREAM"
              : null;

      if (!band) continue;

      sampleCount += 1;
      const admitted = probeRank <= pair.targetClosingRank;

      bandTotals[band].count += 1;
      if (admitted) bandTotals[band].admitted += 1;

      catEntry[band].count += 1;
      if (admitted) catEntry[band].admitted += 1;
    }
  }

  const byBand: Record<ChanceBand, BandBacktestStats> = {
    SAFE: buildBandStats(bandTotals.SAFE.admitted, bandTotals.SAFE.count),
    TARGET: buildBandStats(bandTotals.TARGET.admitted, bandTotals.TARGET.count),
    DREAM: buildBandStats(bandTotals.DREAM.admitted, bandTotals.DREAM.count),
  };

  const byCategory: Partial<Record<Category, CategoryBacktestSummary>> = {};
  for (const [cat, entry] of catTotals.entries()) {
    byCategory[cat] = {
      pairCount: entry.pairs,
      safeHitRatePct: pct(entry.SAFE.admitted, entry.SAFE.count),
      targetHitRatePct: pct(entry.TARGET.admitted, entry.TARGET.count),
      dreamHitRatePct: pct(entry.DREAM.admitted, entry.DREAM.count),
    };
  }

  const isMonotonic =
    byBand.SAFE.hitRatePct !== null &&
    byBand.TARGET.hitRatePct !== null &&
    byBand.DREAM.hitRatePct !== null
      ? byBand.SAFE.hitRatePct >= byBand.TARGET.hitRatePct &&
        byBand.TARGET.hitRatePct >= byBand.DREAM.hitRatePct
      : null;

  return {
    thresholds,
    pairCount: pairs.length,
    sampleCount,
    meanYoyClosingShiftPct:
      pairs.length > 0
        ? Number((yoyShiftSum / pairs.length).toFixed(2))
        : null,
    byBand,
    byCategory,
    isMonotonic,
  };
}

/**
 * Evaluate multiple candidate (safeFactor, dreamFactor) threshold combinations
 * on identical historical pairs to guide empirical band calibration.
 */
export function sweepBacktestThresholds(
  pairs: readonly HistoricalCutoffPair[],
  candidates: readonly BandThresholds[],
  probeMultipliers?: readonly number[]
): BacktestReport[] {
  return candidates.map((thresholds) =>
    runCutoffBacktest(pairs, { thresholds, probeMultipliers })
  );
}
