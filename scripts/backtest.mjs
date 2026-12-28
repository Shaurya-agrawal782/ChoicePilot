import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { parseAndValidateCutoffCsv } from "../lib/import/cutoff-row.ts";
import {
  buildBacktestPairsFromPrograms,
  runCutoffBacktest,
  sweepBacktestThresholds,
} from "../lib/recommendation-engine/backtest.ts";

function parseArgs(argv) {
  let baseYear = 2024;
  let targetYear = 2025;
  let round = null;
  let filePath = null;
  let sweep = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--base-year") {
      baseYear = Number.parseInt(argv[++i] ?? "", 10);
    } else if (arg === "--target-year") {
      targetYear = Number.parseInt(argv[++i] ?? "", 10);
    } else if (arg === "--round") {
      round = Number.parseInt(argv[++i] ?? "", 10);
    } else if (arg === "--file") {
      filePath = argv[++i] ?? null;
    } else if (arg === "--sweep") {
      sweep = true;
    }
  }

  return { baseYear, targetYear, round, filePath, sweep };
}

async function loadPairsFromCsv(filePath, baseYear, targetYear, targetRound) {
  const absPath = path.resolve(process.cwd(), filePath);
  const content = fs.readFileSync(absPath, "utf8");
  const parsed = parseAndValidateCutoffCsv(content);

  const progMap = new Map();
  for (const { row } of parsed.rows) {
    const key = `${row.college_slug}|${row.branch_code}|${row.exam_accepted}`;
    if (!progMap.has(key)) {
      progMap.set(key, {
        id: key,
        branchCode: row.branch_code,
        branchName: row.branch_name,
        degree: row.degree,
        annualFee: row.annual_fee ?? null,
        averagePackage: row.average_package ?? null,
        college: {
          name: row.college_name,
          slug: row.college_slug,
          city: row.city,
          state: row.state,
          type: row.college_type,
        },
        cutoffs: [],
      });
    }
    progMap.get(key).cutoffs.push({
      year: row.year,
      round: row.round,
      category: row.category,
      quota: row.quota,
      seatPool: row.seat_pool,
      rankType: row.rank_type,
      closingRank: row.closing_rank,
    });
  }

  return buildBacktestPairsFromPrograms(
    [...progMap.values()],
    baseYear,
    targetYear,
    targetRound
  );
}

async function loadPairsFromDb(baseYear, targetYear, targetRound) {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL or DIRECT_URL is required for DB backtest.");
  }

  const pool = new Pool({ connectionString });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const programs = await prisma.program.findMany({
      include: {
        college: true,
        cutoffs: {
          where: { year: { in: [baseYear, targetYear] } },
          orderBy: [{ year: "asc" }, { round: "asc" }],
        },
      },
    });
    return buildBacktestPairsFromPrograms(programs, baseYear, targetYear, targetRound);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

async function main() {
  const { baseYear, targetYear, round, filePath, sweep } = parseArgs(
    process.argv.slice(2)
  );

  const pairs = filePath
    ? await loadPairsFromCsv(filePath, baseYear, targetYear, round)
    : await loadPairsFromDb(baseYear, targetYear, round);

  if (pairs.length === 0) {
    console.log(
      JSON.stringify(
        {
          status: "no_cross_year_pairs",
          baseYear,
          targetYear,
          round,
          message: `Found 0 programmes with matching ${baseYear} and ${targetYear} cutoffs (matching category, quota, seatPool, and rankType). Import verified multi-year data first.`,
        },
        null,
        2
      )
    );
    return;
  }

  if (sweep) {
    const candidates = [
      { safeFactor: 0.75, dreamFactor: 1.2 },
      { safeFactor: 0.8, dreamFactor: 1.25 },
      { safeFactor: 0.85, dreamFactor: 1.25 },
      { safeFactor: 0.9, dreamFactor: 1.3 },
    ];
    const results = sweepBacktestThresholds(pairs, candidates);
    console.log(
      JSON.stringify(
        {
          status: "ok",
          mode: "threshold_sweep",
          baseYear,
          targetYear,
          results,
        },
        null,
        2
      )
    );
    return;
  }

  const report = runCutoffBacktest(pairs);
  console.log(
    JSON.stringify(
      {
        status: "ok",
        mode: "single_eval",
        baseYear,
        targetYear,
        report,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error("Backtest failed:", err);
  process.exitCode = 1;
});
