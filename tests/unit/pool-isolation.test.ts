import { test } from "vitest";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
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
import {
  findComparePrograms,
  findPredictorPrograms,
  findUserSavedRoutes,
  toCutoffPoints,
  type CutoffPoolFilter,
} from "@/lib/queries/v1-cutoffs";
import { calculateMatch } from "@/lib/recommendation-engine/calculate-match";

interface FixtureCutoff {
  category: Category;
  quota: DomicileQuota;
  seatPool: SeatPool;
  rankType: RankType;
  year: number;
  round: number;
  closingRank: number;
  source: { confidence: ConfidenceLevel; title?: string; url?: string } | null;
}

interface FixtureProgram {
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
  cutoffs: FixtureCutoff[];
}

interface FixtureSavedRoute {
  id: string;
  userId: string;
  programId: string;
  note: string | null;
  orderIndex: number;
  createdAt: Date;
}

function matchesCutoffFilter(
  cutoff: FixtureCutoff,
  where?: CutoffPoolFilter
): boolean {
  if (!where) return true;
  return (
    cutoff.category === where.category &&
    cutoff.quota === where.quota &&
    cutoff.seatPool === where.seatPool
  );
}

function createInMemoryDb(
  programsFixture: FixtureProgram[],
  savedRoutesFixture: FixtureSavedRoute[]
) {
  const captured: {
    predictorWhere: CutoffPoolFilter | null;
    compareIncludeWhere: CutoffPoolFilter | null;
    savedIncludeWhere: CutoffPoolFilter | null;
  } = {
    predictorWhere: null,
    compareIncludeWhere: null,
    savedIncludeWhere: null,
  };

  function filterProgramCutoffs(
    program: FixtureProgram,
    cutoffsInclude?: {
      where: CutoffPoolFilter;
      orderBy?: Array<{ year: "desc" } | { round: "asc" }>;
      take: number;
    }
  ) {
    const where = cutoffsInclude?.where;
    const filtered = program.cutoffs
      .filter((c) => matchesCutoffFilter(c, where))
      .sort((a, b) => (b.year !== a.year ? b.year - a.year : a.round - b.round));
    const take = cutoffsInclude?.take ?? filtered.length;
    return filtered.slice(0, take);
  }

  return {
    captured,
    program: {
      async findMany(args: {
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
      }) {
        if (args.where?.cutoffs?.some) {
          captured.predictorWhere = args.where.cutoffs.some;
        } else {
          captured.compareIncludeWhere = args.include?.cutoffs?.where ?? null;
        }

        const matchedPrograms = programsFixture.filter((prog) => {
          if (args.where?.branchCode?.in) {
            if (!args.where.branchCode.in.includes(prog.branchCode)) return false;
          }
          if (args.where?.id?.in) {
            if (!args.where.id.in.includes(prog.id)) return false;
          }
          if (args.where?.cutoffs?.some) {
            const hasSome = prog.cutoffs.some((c) =>
              matchesCutoffFilter(c, args.where.cutoffs!.some)
            );
            if (!hasSome) return false;
          }
          return true;
        });

        return matchedPrograms.map((prog) => ({
          ...prog,
          cutoffs: filterProgramCutoffs(prog, args.include?.cutoffs),
        }));
      },
    },
    savedRoute: {
      async findMany(args: {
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
      }) {
        const cutoffInclude = args.include?.program?.include?.cutoffs;
        captured.savedIncludeWhere = cutoffInclude?.where ?? null;

        return savedRoutesFixture
          .filter((sr) => sr.userId === args.where.userId)
          .map((sr) => {
            const prog = programsFixture.find((p) => p.id === sr.programId)!;
            return {
              ...sr,
              program: {
                ...prog,
                cutoffs: filterProgramCutoffs(prog, cutoffInclude),
              },
            };
          });
      },
    },
  };
}

function buildFixtures(): {
  programs: FixtureProgram[];
  savedRoutes: FixtureSavedRoute[];
} {
  const college = {
    id: "col-lnct",
    name: "LNCT Bhopal",
    slug: "lnct-bhopal",
    city: "Bhopal",
    state: "Madhya Pradesh",
    type: "PRIVATE" as CollegeType,
  };

  const cseProgram: FixtureProgram = {
    id: "prog-cse",
    branchCode: "CSE",
    branchName: "Computer Science Engineering",
    degree: "B.Tech",
    examAccepted: "JEE_MAIN",
    annualFee: 120000,
    averagePackage: 5.2,
    highestPackage: 18.0,
    college,
    cutoffs: [
      {
        category: "GENERAL",
        quota: "MP_DOMICILE",
        seatPool: "FEMALE",
        rankType: "CRL",
        year: 2025,
        round: 1,
        closingRank: 65000,
        source: { confidence: "VERIFIED" },
      },
      {
        category: "GENERAL",
        quota: "ALL_INDIA",
        seatPool: "OPEN",
        rankType: "CRL",
        year: 2025,
        round: 1,
        closingRank: 25000,
        source: { confidence: "VERIFIED" },
      },
      {
        category: "GENERAL",
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        rankType: "CRL",
        year: 2024,
        round: 1,
        closingRank: 54000,
        source: { confidence: "VERIFIED" },
      },
      {
        category: "GENERAL",
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        rankType: "CRL",
        year: 2025,
        round: 1,
        closingRank: 45000,
        source: { confidence: "VERIFIED" },
      },
    ],
  };

  const femaleOnlyProgram: FixtureProgram = {
    id: "prog-aiml-female-only",
    branchCode: "AIML",
    branchName: "AI & ML",
    degree: "B.Tech",
    examAccepted: "JEE_MAIN",
    annualFee: 125000,
    averagePackage: 4.8,
    highestPackage: 14.0,
    college,
    cutoffs: [
      {
        category: "GENERAL",
        quota: "MP_DOMICILE",
        seatPool: "FEMALE",
        rankType: "CRL",
        year: 2025,
        round: 1,
        closingRank: 70000,
        source: { confidence: "VERIFIED" },
      },
    ],
  };

  const savedRoutes: FixtureSavedRoute[] = [
    {
      id: "sr-1",
      userId: "user-1",
      programId: "prog-cse",
      note: null,
      orderIndex: 0,
      createdAt: new Date("2026-01-01T00:00:00Z"),
    },
    {
      id: "sr-2",
      userId: "user-1",
      programId: "prog-aiml-female-only",
      note: null,
      orderIndex: 1,
      createdAt: new Date("2026-01-02T00:00:00Z"),
    },
  ];

  return { programs: [cseProgram, femaleOnlyProgram], savedRoutes };
}

test("predictor query uses quota=MP_DOMICILE and seatPool=OPEN across multiple years without cross-pool bleed", async () => {
  const { programs, savedRoutes } = buildFixtures();
  const db = createInMemoryDb(programs, savedRoutes);

  const result = await findPredictorPrograms(db, ["CSE", "AIML"], "GENERAL");

  assert.equal(db.captured.predictorWhere?.quota, "MP_DOMICILE");
  assert.equal(db.captured.predictorWhere?.seatPool, "OPEN");

  // femaleOnlyProgram has no OPEN cutoff so it must not be returned
  assert.equal(result.length, 1);
  assert.equal(result[0].id, "prog-cse");
  assert.equal(result[0].cutoffs.length, 2);
  assert.equal(result[0].cutoffs[0].year, 2025);
  assert.equal(result[0].cutoffs[0].closingRank, 45000);

  const forScoring = result.map((p) => ({
    id: p.id,
    branchCode: p.branchCode,
    branchName: p.branchName,
    degree: p.degree,
    annualFee: p.annualFee,
    averagePackage: p.averagePackage,
    college: p.college,
    cutoffs: toCutoffPoints(p.cutoffs),
  }));

  const outsideOpen = calculateMatch(forScoring, {
    rank: 62000,
    preferredBranches: ["CSE", "AIML"],
    priority: "BALANCED",
  });
  assert.equal(
    outsideOpen.safe.length + outsideOpen.target.length + outsideOpen.dream.length,
    0
  );

  const withinOpen = calculateMatch(forScoring, {
    rank: 42000,
    preferredBranches: ["CSE", "AIML"],
    priority: "BALANCED",
  });
  assert.equal(withinOpen.target.length, 1);
  assert.equal(withinOpen.target[0].closingRank, 45000);
  // 54000 (2024) -> 45000 (2025) = 17% tightening warning surfaced cleanly
  assert.ok(
    withinOpen.target[0].warnings.some((w) => /tightened 17% vs 2024/i.test(w))
  );
});

test("explicit FEMALE seatPool query isolates strictly to FEMALE pool without falling back to OPEN", async () => {
  const { programs, savedRoutes } = buildFixtures();
  const db = createInMemoryDb(programs, savedRoutes);

  const result = await findPredictorPrograms(db, ["CSE", "AIML"], "GENERAL", {
    quota: "MP_DOMICILE",
    seatPool: "FEMALE",
  });

  assert.equal(db.captured.predictorWhere?.seatPool, "FEMALE");
  assert.equal(result.length, 2);
  assert.equal(result[0].cutoffs[0].closingRank, 65000);
  assert.equal(result[1].cutoffs[0].closingRank, 70000);
});

test("compare page query uses quota=MP_DOMICILE and seatPool=OPEN by default", async () => {
  const { programs, savedRoutes } = buildFixtures();
  const db = createInMemoryDb(programs, savedRoutes);

  const result = await findComparePrograms(
    db,
    ["prog-cse", "prog-aiml-female-only"],
    "GENERAL"
  );

  assert.equal(db.captured.compareIncludeWhere?.quota, "MP_DOMICILE");
  assert.equal(db.captured.compareIncludeWhere?.seatPool, "OPEN");

  const cse = result.find((p) => p.id === "prog-cse");
  const femaleOnly = result.find((p) => p.id === "prog-aiml-female-only");

  assert.equal(cse?.cutoffs.length, 2);
  assert.equal(cse?.cutoffs[0].closingRank, 45000);
  assert.equal(femaleOnly?.cutoffs.length, 0);
});

test("saved-routes API and dashboard query use quota=MP_DOMICILE and seatPool=OPEN", async () => {
  const { programs, savedRoutes } = buildFixtures();
  const db = createInMemoryDb(programs, savedRoutes);

  const result = await findUserSavedRoutes(db, "user-1");

  assert.equal(db.captured.savedIncludeWhere?.quota, "MP_DOMICILE");
  assert.equal(db.captured.savedIncludeWhere?.seatPool, "OPEN");

  assert.equal(result.length, 2);
  const cseRoute = result.find((r) => r.programId === "prog-cse");
  const femaleOnlyRoute = result.find(
    (r) => r.programId === "prog-aiml-female-only"
  );

  assert.equal(cseRoute?.program.cutoffs.length, 2);
  assert.equal(cseRoute?.program.cutoffs[0].closingRank, 45000);
  assert.equal(femaleOnlyRoute?.program.cutoffs.length, 0);
});

test("all four v1 query call sites delegate to v1-cutoffs helpers", () => {
  const root = process.cwd();
  const predictorSrc = fs.readFileSync(
    path.join(root, "app/api/predictor/route.ts"),
    "utf8"
  );
  const compareSrc = fs.readFileSync(
    path.join(root, "app/compare/page.tsx"),
    "utf8"
  );
  const savedApiSrc = fs.readFileSync(
    path.join(root, "app/api/saved-routes/route.ts"),
    "utf8"
  );
  const dashboardSrc = fs.readFileSync(
    path.join(root, "app/dashboard/page.tsx"),
    "utf8"
  );

  assert.match(predictorSrc, /\bfindPredictorPrograms\(/);
  assert.match(compareSrc, /\bfindComparePrograms\(/);
  assert.match(savedApiSrc, /\bfindUserSavedRoutes\(/);
  assert.match(dashboardSrc, /\bfindUserSavedRoutes\(/);
});
