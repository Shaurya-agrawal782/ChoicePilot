import type {
  BranchCode,
  Category,
  CollegeType,
  ConfidenceLevel,
  DomicileQuota,
  ExamType,
  SeatPool,
} from "@prisma/client";

export const V1_QUOTA: DomicileQuota = "MP_DOMICILE";
export const V1_SEAT_POOL: SeatPool = "OPEN";
export const V1_YEAR = 2025;
export const V1_ROUND = 1;

export const V1_POOL_NOTICE =
  "Based on MP-domicile, Open-pool cutoffs only. Ranks are treated as common (CRL) ranks until verified against the official source.";

export interface V1CutoffWhere {
  category: Category;
  quota: DomicileQuota;
  seatPool: SeatPool;
  year: number;
  round: number;
}

export function buildV1CutoffWhere(category: Category): V1CutoffWhere {
  return {
    category,
    quota: V1_QUOTA,
    seatPool: V1_SEAT_POOL,
    year: V1_YEAR,
    round: V1_ROUND,
  };
}

export interface ProgramWithV1Cutoff {
  id: string;
  branchCode: BranchCode;
  branchName: string;
  degree: string;
  examAccepted: ExamType;
  annualFee: number | null;
  averagePackage: number | null;
  highestPackage: number | null;
  college: {
    id: string;
    name: string;
    slug: string;
    city: string;
    state: string;
    type: CollegeType;
  };
  cutoffs: Array<{
    closingRank: number;
    source: { confidence: ConfidenceLevel } | null;
  }>;
}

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
        cutoffs?: { some: V1CutoffWhere };
      };
      include: {
        college: true;
        cutoffs: {
          where: V1CutoffWhere;
          include: { source: true };
          take: number;
        };
      };
    }) => Promise<ProgramWithV1Cutoff[]>;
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
              where: V1CutoffWhere;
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
  category: Category
): Promise<ProgramWithV1Cutoff[]> {
  const cutoffWhere = buildV1CutoffWhere(category);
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
        take: 1,
      },
    },
  });
}

export function findComparePrograms(
  db: ProgramQueryDb,
  programIds: string[],
  category: Category
): Promise<ProgramWithV1Cutoff[]> {
  const cutoffWhere = buildV1CutoffWhere(category);
  return db.program.findMany({
    where: {
      id: { in: programIds },
    },
    include: {
      college: true,
      cutoffs: {
        where: cutoffWhere,
        include: { source: true },
        take: 1,
      },
    },
  });
}

export function findUserSavedRoutes(
  db: SavedRouteQueryDb,
  userId: string
): Promise<SavedRouteWithV1Cutoff[]> {
  const cutoffWhere = buildV1CutoffWhere("GENERAL");
  return db.savedRoute.findMany({
    where: { userId },
    include: {
      program: {
        include: {
          college: true,
          cutoffs: {
            where: cutoffWhere,
            take: 1,
          },
        },
      },
    },
    orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
  });
}
