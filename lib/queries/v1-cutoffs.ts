import type {
  BranchCode,
  Category,
  CollegeType,
  ConfidenceLevel,
  DomicileQuota,
  ExamType,
  RankType,
  SeatPool,
} from "@prisma/client";
import type { CutoffPoint } from "../recommendation-engine/calculate-match";

export const V1_QUOTA: DomicileQuota = "MP_DOMICILE";
export const V1_SEAT_POOL: SeatPool = "OPEN";

export const V1_POOL_NOTICE =
  "Based on MP-domicile, Open-pool cutoffs only. Ranks are treated as common (CRL) ranks until verified against the official source.";

export interface CutoffPoolFilter {
  category: Category;
  quota: DomicileQuota;
  seatPool: SeatPool;
}

export function buildCutoffWhere(
  category: Category,
  quota: DomicileQuota = V1_QUOTA,
  seatPool: SeatPool = V1_SEAT_POOL
): CutoffPoolFilter {
  return {
    category,
    quota,
    seatPool,
  };
}

/**
 * Backward-compatible alias that builds a strict MP_DOMICILE + OPEN pool filter.
 */
export function buildV1CutoffWhere(category: Category): CutoffPoolFilter {
  return buildCutoffWhere(category, V1_QUOTA, V1_SEAT_POOL);
}

export interface RawCutoffRecord {
  year: number;
  round: number;
  closingRank: number;
  openingRank?: number | null;
  quota?: DomicileQuota;
  seatPool?: SeatPool;
  rankType?: RankType;
  source: {
    confidence: ConfidenceLevel;
    title?: string | null;
    url?: string | null;
  } | null;
}

export interface ProgramWithCutoffs {
  id: string;
  branchCode: BranchCode;
  branchName: string;
  degree: string;
  examAccepted: ExamType;
  annualFee: number | null;
  averagePackage: number | null;
  highestPackage: number | null;
  placementYear?: string | null;
  college: {
    id: string;
    name: string;
    slug: string;
    city: string;
    state: string;
    type: CollegeType;
  };
  cutoffs: RawCutoffRecord[];
}

export type ProgramWithV1Cutoff = ProgramWithCutoffs;

export interface SavedRouteWithV1Cutoff {
  id: string;
  programId: string;
  note: string | null;
  orderIndex: number;
  createdAt: Date;
  program: {
    id: string;
    branchCode: BranchCode;
    branchName: string;
    degree: string;
    examAccepted: ExamType;
    annualFee: number | null;
    averagePackage: number | null;
    college: {
      name: string;
      slug: string;
      city: string;
      state: string;
    };
    cutoffs: Array<{
      year?: number;
      round?: number;
      closingRank: number;
    }>;
  };
}

interface ProgramQueryDb {
  program: {
    findMany: (args: {
      where: {
        branchCode?: { in: BranchCode[] };
        id?: { in: string[] };
        cutoffs?: { some: CutoffPoolFilter };
      };
      include: {
        college: true;
        cutoffs: {
          where: CutoffPoolFilter;
          include: { source: true };
          orderBy?: Array<{ year: "desc" } | { round: "asc" }>;
          take: number;
        };
      };
    }) => Promise<ProgramWithCutoffs[]>;
  };
}

interface SavedRouteQueryDb {
  savedRoute: {
    findMany: (args: {
      where: { userId: string };
      include: {
        program: {
          include: {
            college: true;
            cutoffs: {
              where: CutoffPoolFilter;
              orderBy?: Array<{ year: "desc" } | { round: "asc" }>;
              take: number;
            };
          };
        };
      };
      orderBy: Array<{ orderIndex: "asc" } | { createdAt: "asc" }>;
    }) => Promise<SavedRouteWithV1Cutoff[]>;
  };
}

export function findPredictorPrograms(
  db: ProgramQueryDb,
  preferredBranches: BranchCode[],
  category: Category,
  options?: { quota?: DomicileQuota; seatPool?: SeatPool }
): Promise<ProgramWithCutoffs[]> {
  const cutoffWhere = buildCutoffWhere(
    category,
    options?.quota ?? V1_QUOTA,
    options?.seatPool ?? V1_SEAT_POOL
  );

  return db.program.findMany({
    where: {
      branchCode: { in: preferredBranches },
      cutoffs: { some: cutoffWhere },
    },
    include: {
      college: true,
      cutoffs: {
        where: cutoffWhere,
        include: { source: true },
        orderBy: [{ year: "desc" }, { round: "asc" }],
        take: 10,
      },
    },
  });
}

export function findComparePrograms(
  db: ProgramQueryDb,
  programIds: string[],
  category: Category,
  options?: { quota?: DomicileQuota; seatPool?: SeatPool }
): Promise<ProgramWithCutoffs[]> {
  const cutoffWhere = buildCutoffWhere(
    category,
    options?.quota ?? V1_QUOTA,
    options?.seatPool ?? V1_SEAT_POOL
  );

  return db.program.findMany({
    where: {
      id: { in: programIds },
    },
    include: {
      college: true,
      cutoffs: {
        where: cutoffWhere,
        include: { source: true },
        orderBy: [{ year: "desc" }, { round: "asc" }],
        take: 10,
      },
    },
  });
}

export function findUserSavedRoutes(
  db: SavedRouteQueryDb,
  userId: string
): Promise<SavedRouteWithV1Cutoff[]> {
  const cutoffWhere = buildCutoffWhere("GENERAL", V1_QUOTA, V1_SEAT_POOL);
  return db.savedRoute.findMany({
    where: { userId },
    include: {
      program: {
        include: {
          college: true,
          cutoffs: {
            where: cutoffWhere,
            orderBy: [{ year: "desc" }, { round: "asc" }],
            take: 2,
          },
        },
      },
    },
    orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
  });
}

/**
 * Convert Prisma cutoff rows into typed engine CutoffPoint items.
 */
export function toCutoffPoints(
  cutoffs: readonly RawCutoffRecord[]
): CutoffPoint[] {
  return cutoffs.map((c) => ({
    year: c.year,
    round: c.round,
    closingRank: c.closingRank,
    openingRank: c.openingRank ?? null,
    quota: c.quota,
    seatPool: c.seatPool,
    rankType: c.rankType,
    sourceConfidence: c.source?.confidence ?? null,
    sourceTitle: c.source?.title ?? null,
    sourceUrl: c.source?.url ?? null,
  }));
}

/**
 * Format a clear, honest pool and rank-basis notice matching the queried quota/pool.
 */
export function describeCutoffPoolNotice(
  quota: DomicileQuota = V1_QUOTA,
  seatPool: SeatPool = V1_SEAT_POOL
): string {
  if (quota === "MP_DOMICILE" && seatPool === "OPEN") {
    return V1_POOL_NOTICE;
  }

  const quotaText =
    quota === "MP_DOMICILE"
      ? "MP-domicile"
      : quota === "ALL_INDIA"
        ? "All-India"
        : quota.replace("_", " ").toLowerCase();
  const poolText = seatPool.replace("_", " ");

  return `Filtered strictly to ${quotaText}, ${poolText}-pool cutoffs without cross-pool fallback. Check each card badge for CRL vs Category Rank basis.`;
}
