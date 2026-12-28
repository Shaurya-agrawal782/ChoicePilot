import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  findComparePrograms,
  findPredictorPrograms,
  findUserSavedRoutes,
} from "../lib/queries/v1-cutoffs.ts";
import { calculateMatch } from "../lib/recommendation-engine/calculate-match.ts";

function matchesCutoffFilter(cutoff, where) {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => cutoff[key] === value);
}

/**
 * In-memory Prisma-like DB that executes the passed `where`, `include.cutoffs.where`,
 * and `take` arguments directly against cutoff fixtures.
 */
function createInMemoryDb(programsFixture, savedRoutesFixture) {
  const captured = {
    predictorWhere: null,
    compareIncludeWhere: null,
    savedIncludeWhere: null,
  };

  function filterProgramCutoffs(program, cutoffsInclude) {
    const where = cutoffsInclude?.where;
    const filtered = program.cutoffs.filter((c) => matchesCutoffFilter(c, where));
    const take = cutoffsInclude?.take ?? filtered.length;
    return filtered.slice(0, take);
  }

  return {
    captured,
    program: {
      async findMany(args) {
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
              matchesCutoffFilter(c, args.where.cutoffs.some)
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
      async findMany(args) {
        const cutoffInclude = args.include?.program?.include?.cutoffs;
        captured.savedIncludeWhere = cutoffInclude?.where ?? null;

        return savedRoutesFixture
          .filter((sr) => sr.userId === args.where.userId)
          .map((sr) => {
            const prog = programsFixture.find((p) => p.id === sr.programId);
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

function buildFixtures() {
  const college = {
    id: "col-lnct",
    name: "LNCT Bhopal",
    slug: "lnct-bhopal",
    city: "Bhopal",
    state: "Madhya Pradesh",
    type: "PRIVATE",
  };

  // Put FEMALE and ALL_INDIA BEFORE MP_DOMICILE + OPEN so missing filters would pick wrong rows
  const cseProgram = {
    id: "prog-cse",
    branchCode: "CSE",
    branchName: "Computer Science Engineering",
    degree: "B.Tech",
    annualFee: 120000,
    averagePackage: 5.2,
    college,
    cutoffs: [
      {
        category: "GENERAL",
        quota: "MP_DOMICILE",
        seatPool: "FEMALE",
        year: 2025,
        round: 1,
        closingRank: 65000,
        source: { confidence: "VERIFIED" },
      },
      {
        category: "GENERAL",
        quota: "ALL_INDIA",
        seatPool: "OPEN",
        year: 2025,
        round: 1,
        closingRank: 25000,
        source: { confidence: "VERIFIED" },
      },
      {
        category: "GENERAL",
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        year: 2025,
        round: 1,
        closingRank: 45000,
        source: { confidence: "VERIFIED" },
      },
    ],
  };

  // Programme with ONLY a FEMALE cutoff in GENERAL/2025/R1
  const femaleOnlyProgram = {
    id: "prog-aiml-female-only",
    branchCode: "AIML",
    branchName: "AI & ML",
    degree: "B.Tech",
    annualFee: 125000,
    averagePackage: 4.8,
    college,
    cutoffs: [
      {
        category: "GENERAL",
        quota: "MP_DOMICILE",
        seatPool: "FEMALE",
        year: 2025,
        round: 1,
        closingRank: 70000,
        source: { confidence: "VERIFIED" },
      },
    ],
  };

  const savedRoutes = [
    { id: "sr-1", userId: "user-1", programId: "prog-cse" },
    { id: "sr-2", userId: "user-1", programId: "prog-aiml-female-only" },
  ];

  return { programs: [cseProgram, femaleOnlyProgram], savedRoutes };
}

test("predictor query uses only quota=MP_DOMICILE and seatPool=OPEN when OPEN and FEMALE exist", async () => {
  const { programs, savedRoutes } = buildFixtures();
  const db = createInMemoryDb(programs, savedRoutes);

  const result = await findPredictorPrograms(db, ["CSE", "AIML"], "GENERAL");

  assert.equal(db.captured.predictorWhere.quota, "MP_DOMICILE");
  assert.equal(db.captured.predictorWhere.seatPool, "OPEN");

  // femaleOnlyProgram has no OPEN cutoff so it must not be returned
  assert.equal(result.length, 1);
  assert.equal(result[0].id, "prog-cse");
  assert.equal(result[0].cutoffs.length, 1);
  assert.equal(result[0].cutoffs[0].closingRank, 45000);

  // Scoring at rank 62000 (within FEMALE 65000, outside OPEN 1.25x = 56250) yields zero matches
  const forScoring = result.map((p) => ({
    id: p.id,
    branchCode: p.branchCode,
    branchName: p.branchName,
    degree: p.degree,
    annualFee: p.annualFee,
    averagePackage: p.averagePackage,
    college: p.college,
    closingRank: p.cutoffs[0].closingRank,
    sourceConfidence: p.cutoffs[0].source?.confidence ?? null,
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
});

test("compare page query uses only quota=MP_DOMICILE and seatPool=OPEN", async () => {
  const { programs, savedRoutes } = buildFixtures();
  const db = createInMemoryDb(programs, savedRoutes);

  const result = await findComparePrograms(
    db,
    ["prog-cse", "prog-aiml-female-only"],
    "GENERAL"
  );

  assert.equal(db.captured.compareIncludeWhere.quota, "MP_DOMICILE");
  assert.equal(db.captured.compareIncludeWhere.seatPool, "OPEN");

  const cse = result.find((p) => p.id === "prog-cse");
  const femaleOnly = result.find((p) => p.id === "prog-aiml-female-only");

  assert.equal(cse.cutoffs.length, 1);
  assert.equal(cse.cutoffs[0].closingRank, 45000);
  assert.equal(femaleOnly.cutoffs.length, 0);
});

test("saved-routes API and dashboard query use only quota=MP_DOMICILE and seatPool=OPEN", async () => {
  const { programs, savedRoutes } = buildFixtures();
  const db = createInMemoryDb(programs, savedRoutes);

  const result = await findUserSavedRoutes(db, "user-1");

  assert.equal(db.captured.savedIncludeWhere.quota, "MP_DOMICILE");
  assert.equal(db.captured.savedIncludeWhere.seatPool, "OPEN");

  assert.equal(result.length, 2);
  const cseRoute = result.find((r) => r.programId === "prog-cse");
  const femaleOnlyRoute = result.find(
    (r) => r.programId === "prog-aiml-female-only"
  );

  assert.equal(cseRoute.program.cutoffs.length, 1);
  assert.equal(cseRoute.program.cutoffs[0].closingRank, 45000);
  assert.equal(femaleOnlyRoute.program.cutoffs.length, 0);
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

