import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { parseAndValidateCutoffCsv } from "../lib/import/cutoff-row.ts";

function parseArgs(argv) {
  let filePath = null;
  let dryRun = false;
  let replaceDemo = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--replace-demo") {
      replaceDemo = true;
    } else if (arg === "--file") {
      filePath = argv[i + 1] ?? null;
      i += 1;
    } else if (arg.startsWith("--file=")) {
      filePath = arg.slice("--file=".length);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!filePath) {
    throw new Error(
      "Missing required --file <path> argument.\nUsage: node scripts/import-cutoffs.mjs --file data/cutoffs.csv [--dry-run] [--replace-demo]"
    );
  }

  return { filePath: path.resolve(process.cwd(), filePath), dryRun, replaceDemo };
}

async function runImport() {
  const { filePath, dryRun, replaceDemo } = parseArgs(process.argv.slice(2));

  if (!fs.existsSync(filePath)) {
    throw new Error(`CSV file not found: ${filePath}`);
  }

  const csvText = fs.readFileSync(filePath, "utf8");
  const { rows, summary } = parseAndValidateCutoffCsv(csvText);

  console.log("CSV validation passed:");
  console.log(`  File:       ${filePath}`);
  console.log(`  Rows:       ${summary.totalRows}`);
  console.log(`  Colleges:   ${summary.colleges}`);
  console.log(`  Programmes: ${summary.programs}`);
  console.log(`  Years:      ${summary.years.join(", ")}`);
  console.log(`  Categories: ${summary.categories.join(", ")}`);
  console.log(`  Quotas:     ${summary.quotas.join(", ")}`);
  console.log(`  Seat Pools: ${summary.seatPools.join(", ")}`);

  if (dryRun) {
    console.log(
      `Dry-run mode enabled: no database changes applied${replaceDemo ? " (--replace-demo skipped)" : ""}.`
    );
    return;
  }

  const dbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error("DATABASE_URL or DIRECT_URL is not set in environment.");
  }

  const pool = new Pool({ connectionString: dbUrl });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    const stats = await prisma.$transaction(
      async (tx) => {
        let removedDemoCutoffs = 0;

        if (replaceDemo) {
          const demoSources = await tx.dataSource.findMany({
            where: { confidence: "DEMO" },
            select: { id: true },
          });
          const demoIds = demoSources.map((s) => s.id);
          if (demoIds.length > 0) {
            const delCutoffs = await tx.cutoff.deleteMany({
              where: { sourceId: { in: demoIds } },
            });
            removedDemoCutoffs = delCutoffs.count;
            await tx.dataSource.deleteMany({
              where: { id: { in: demoIds } },
            });
          }
        }

        const collegeIdBySlug = new Map();
        const programIdByKey = new Map();
        const sourceIdByKey = new Map();

        let collegesUpserted = 0;
        let programsUpserted = 0;
        let sourcesCreated = 0;
        let cutoffsUpserted = 0;

          const preparedCutoffs = [];

        for (const { row } of rows) {
          // 1. Upsert College
          let collegeId = collegeIdBySlug.get(row.college_slug);
          if (!collegeId) {
            const college = await tx.college.upsert({
              where: { slug: row.college_slug },
              update: {
                name: row.college_name,
                city: row.city,
                state: row.state,
                type: row.college_type,
              },
              create: {
                name: row.college_name,
                slug: row.college_slug,
                city: row.city,
                state: row.state,
                type: row.college_type,
              },
              select: { id: true },
            });
            collegeId = college.id;
            collegeIdBySlug.set(row.college_slug, collegeId);
            collegesUpserted += 1;
          }

          // 2. Upsert Program (only overwrite optional fee/placement fields when supplied)
          const progKey = `${collegeId}|${row.branch_code}|${row.exam_accepted}`;
          let programId = programIdByKey.get(progKey);
          if (!programId) {
            const updateData = {
              branchName: row.branch_name,
              degree: row.degree,
              durationYears: row.duration_years,
            };
            if (
              replaceDemo ||
              (row.annual_fee !== null && row.annual_fee !== undefined)
            ) {
              updateData.annualFee = row.annual_fee ?? null;
            }
            if (
              replaceDemo ||
              (row.average_package !== null &&
                row.average_package !== undefined)
            ) {
              updateData.averagePackage = row.average_package ?? null;
            }
            if (
              replaceDemo ||
              (row.highest_package !== null &&
                row.highest_package !== undefined)
            ) {
              updateData.highestPackage = row.highest_package ?? null;
            }
            if (
              replaceDemo ||
              (row.placement_year !== null && row.placement_year !== undefined)
            ) {
              updateData.placementYear = row.placement_year ?? null;
            }

            const program = await tx.program.upsert({
              where: {
                collegeId_branchCode_examAccepted: {
                  collegeId,
                  branchCode: row.branch_code,
                  examAccepted: row.exam_accepted,
                },
              },
              update: updateData,
              create: {
                collegeId,
                branchCode: row.branch_code,
                branchName: row.branch_name,
                degree: row.degree,
                durationYears: row.duration_years,
                examAccepted: row.exam_accepted,
                annualFee: row.annual_fee ?? null,
                averagePackage: row.average_package ?? null,
                highestPackage: row.highest_package ?? null,
                placementYear: row.placement_year ?? null,
              },
              select: { id: true },
            });
            programId = program.id;
            programIdByKey.set(progKey, programId);
            programsUpserted += 1;
          }

          // 3. Find or create DataSource
          const sourceKey = [
            row.source_title,
            row.source_url ?? "",
            String(row.year),
            row.source_type,
            row.confidence,
            row.source_sha256 ?? "",
          ].join("|");
          let sourceId = sourceIdByKey.get(sourceKey);
          if (!sourceId) {
            const existingSource = await tx.dataSource.findFirst({
              where: {
                title: row.source_title,
                url: row.source_url ?? null,
                academicYear: String(row.year),
                sourceType: row.source_type,
                confidence: row.confidence,
                fileSha256: row.source_sha256 ?? null,
              },
              select: { id: true },
            });

            if (existingSource) {
              sourceId = existingSource.id;
            } else {
              const createdSource = await tx.dataSource.create({
                data: {
                  title: row.source_title,
                  url: row.source_url ?? null,
                  sourceType: row.source_type,
                  academicYear: String(row.year),
                  confidence: row.confidence,
                  verifiedAt: row.confidence === "VERIFIED" ? new Date() : null,
                  downloadedAt: row.source_downloaded_at
                    ? new Date(row.source_downloaded_at)
                    : null,
                  fileSha256: row.source_sha256 ?? null,
                  notes: row.source_notes ?? null,
                },
                select: { id: true },
              });
              sourceId = createdSource.id;
              sourcesCreated += 1;
            }
            sourceIdByKey.set(sourceKey, sourceId);
          }

          // 4. Stage Cutoff for batched createMany / selective update
          preparedCutoffs.push({
            programId,
            sourceId,
            counsellingAuthority: row.counselling_authority,
            year: row.year,
            round: row.round,
            category: row.category,
            quota: row.quota,
            seatPool: row.seat_pool,
            rankType: row.rank_type,
            openingRank: row.opening_rank ?? null,
            closingRank: row.closing_rank,
          });
        }

        const uniqueProgIds = [...new Set(preparedCutoffs.map((c) => c.programId))];
        const existingCutoffs =
          uniqueProgIds.length > 0
            ? await tx.cutoff.findMany({
                where: { programId: { in: uniqueProgIds } },
                select: {
                  id: true,
                  programId: true,
                  year: true,
                  round: true,
                  category: true,
                  quota: true,
                  seatPool: true,
                  sourceId: true,
                  counsellingAuthority: true,
                  rankType: true,
                  openingRank: true,
                  closingRank: true,
                },
              })
            : [];

        const existingByKey = new Map(
          existingCutoffs.map((c) => [
            `${c.programId}|${c.year}|${c.round}|${c.category}|${c.quota}|${c.seatPool}`,
            c,
          ])
        );

        const toCreate = [];
        const toUpdate = [];
        for (const item of preparedCutoffs) {
          const key = `${item.programId}|${item.year}|${item.round}|${item.category}|${item.quota}|${item.seatPool}`;
          const prev = existingByKey.get(key);
          if (!prev) {
            toCreate.push(item);
          } else if (
            prev.sourceId !== item.sourceId ||
            prev.counsellingAuthority !== item.counsellingAuthority ||
            prev.rankType !== item.rankType ||
            prev.openingRank !== item.openingRank ||
            prev.closingRank !== item.closingRank
          ) {
            toUpdate.push({ id: prev.id, item });
          }
          cutoffsUpserted += 1;
        }

        if (toCreate.length > 0) {
          await tx.cutoff.createMany({ data: toCreate });
        }
        for (const { id, item } of toUpdate) {
          await tx.cutoff.update({
            where: { id },
            data: {
              sourceId: item.sourceId,
              counsellingAuthority: item.counsellingAuthority,
              rankType: item.rankType,
              openingRank: item.openingRank,
              closingRank: item.closingRank,
            },
          });
        }

        if (replaceDemo) {
          await tx.program.deleteMany({
            where: {
              cutoffs: { none: {} },
              savedRoutes: { none: {} },
            },
          });
          await tx.college.deleteMany({
            where: { programs: { none: {} } },
          });
        }

        return {
          removedDemoCutoffs,
          collegesUpserted,
          programsUpserted,
          sourcesCreated,
          cutoffsUpserted,
        };
      },
      { timeout: 120_000 }
    );

    console.log("Import completed:");
    if (replaceDemo) {
      console.log(`  Removed DEMO cutoffs: ${stats.removedDemoCutoffs}`);
    }
    console.log(`  Colleges upserted:    ${stats.collegesUpserted}`);
    console.log(`  Programmes upserted:  ${stats.programsUpserted}`);
    console.log(`  DataSources created:  ${stats.sourcesCreated}`);
    console.log(`  Cutoffs upserted:     ${stats.cutoffsUpserted}`);
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

runImport().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
