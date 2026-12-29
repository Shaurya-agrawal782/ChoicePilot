import fs from "node:fs";
import path from "node:path";
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  aggregateAndBuildCsvRecords,
  DTE_MP_TARGET_COLLEGES,
  extractDteMpPageRows,
  mapDomicileQuota,
  mapDteMpBranch,
  matchTargetCollege,
  parseAllottedCategory,
  serializeCutoffsToCsv,
  toPdfTextItems,
} from "../lib/import/dte-mp-parser.ts";

const CORE_PDF_SLOTS = [
  { file: "dte-mp-2024-r1.pdf", year: 2024, round: 1, title: "DTE MP 2024 B.Tech First Round Cutoff" },
  { file: "dte-mp-2024-r2.pdf", year: 2024, round: 2, title: "DTE MP 2024 B.Tech Second Round Cutoff" },
  { file: "dte-mp-2025-r1.pdf", year: 2025, round: 1, title: "DTE MP 2025 B.Tech First Round Cutoff" },
  { file: "dte-mp-2025-r2.pdf", year: 2025, round: 2, title: "DTE MP 2025 B.Tech Second Round Cutoff" },
];

function parseArgs(argv) {
  let outPath = "data/verified-cutoffs.csv";
  let collegeSlugFilter = null;
  let yearsFilter = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--out") {
      outPath = argv[++i] ?? outPath;
    } else if (arg.startsWith("--out=")) {
      outPath = arg.slice("--out=".length);
    } else if (arg === "--college") {
      collegeSlugFilter = argv[++i] ?? null;
    } else if (arg.startsWith("--college=")) {
      collegeSlugFilter = arg.slice("--college=".length);
    } else if (arg === "--years") {
      const raw = argv[++i] ?? "";
      yearsFilter = raw
        .split(",")
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n));
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (
    collegeSlugFilter &&
    !DTE_MP_TARGET_COLLEGES.some((c) => c.slug === collegeSlugFilter)
  ) {
    throw new Error(
      `Unknown --college slug "${collegeSlugFilter}". Valid: ${DTE_MP_TARGET_COLLEGES.map((c) => c.slug).join(", ")}`
    );
  }

  return {
    outPath: path.resolve(process.cwd(), outPath),
    collegeSlugFilter,
    yearsFilter,
  };
}

async function main() {
  const { outPath, collegeSlugFilter, yearsFilter } = parseArgs(
    process.argv.slice(2)
  );

  const manifestPath = path.resolve(process.cwd(), "data/raw/manifest.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest not found: ${manifestPath}`);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const manifestByFile = new Map(
    (manifest.files ?? []).map((entry) => [entry.fileName, entry])
  );

  const slots = CORE_PDF_SLOTS.filter(
    (slot) => !yearsFilter || yearsFilter.includes(slot.year)
  );

  const normalizedCandidates = [];
  const counters = {
    totalExtractedRows: 0,
    matchedCollegeRows: 0,
    skippedNonTargetCollege: 0,
    skippedNonCoreBranch: 0,
    skippedSpecialQuotaOrPool: 0,
    skippedNationalPlayerOrDecimal: 0,
    skippedMalformedRow: 0,
  };

  for (const slot of slots) {
    const manifestEntry = manifestByFile.get(slot.file);
    if (!manifestEntry || !manifestEntry.sourceUrl || !manifestEntry.sha256) {
      throw new Error(
        `Missing manifest provenance for ${slot.file} in data/raw/manifest.json`
      );
    }

    const pdfPath = path.resolve(process.cwd(), "data/raw", slot.file);
    if (!fs.existsSync(pdfPath)) {
      throw new Error(`PDF file missing: ${pdfPath}`);
    }

    const doc = await pdfjsLib.getDocument({
      data: new Uint8Array(fs.readFileSync(pdfPath)),
      verbosity: 0,
    }).promise;

    let fileExtracted = 0;
    let fileKept = 0;

    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const textContent = await page.getTextContent();
      const items = toPdfTextItems(textContent.items);
      const { rows, skipped } = extractDteMpPageRows(items);

      counters.totalExtractedRows += rows.length;
      counters.skippedNationalPlayerOrDecimal += skipped.nationalPlayerOrDecimal;
      counters.skippedMalformedRow += skipped.malformedRow;
      fileExtracted += rows.length;

      for (const row of rows) {
        const collegeSpec = matchTargetCollege(row.instituteName);
        if (!collegeSpec) {
          counters.skippedNonTargetCollege += 1;
          continue;
        }
        if (collegeSlugFilter && collegeSpec.slug !== collegeSlugFilter) {
          continue;
        }
        counters.matchedCollegeRows += 1;

        const branchSpec = mapDteMpBranch(row.branchRaw);
        if (!branchSpec) {
          counters.skippedNonCoreBranch += 1;
          continue;
        }

        const catSpec = parseAllottedCategory(row.allottedCategoryRaw);
        const quota = mapDomicileQuota(row.domicileRaw, row.instituteType);
        if (!catSpec || !quota) {
          counters.skippedSpecialQuotaOrPool += 1;
          continue;
        }

        fileKept += 1;
        normalizedCandidates.push({
          collegeSlug: collegeSpec.slug,
          collegeName: collegeSpec.name,
          city: collegeSpec.city,
          state: collegeSpec.state,
          collegeType: collegeSpec.collegeType,
          branchCode: branchSpec.code,
          branchName: branchSpec.name,
          year: slot.year,
          round: slot.round,
          category: catSpec.category,
          quota,
          seatPool: catSpec.seatPool,
          openingRank: row.openingRank,
          closingRank: row.closingRank,
          officialInstituteName: row.instituteName,
          officialBranchRaw: row.branchRaw,
          officialAllottedCategory: row.allottedCategoryRaw,
          officialDomicile: row.domicileRaw,
          totalAllotted: row.totalAllotted,
          sourceTitle: slot.title,
          sourceUrl: manifestEntry.sourceUrl,
          sourceSha256: manifestEntry.sha256,
          sourceDownloadedAt:
            manifestEntry.downloadedAt ?? new Date().toISOString(),
        });
      }
    }

    console.log(
      `Parsed ${slot.file} (${doc.numPages} pages): extracted=${fileExtracted}, matched_kept=${fileKept}`
    );
  }

  const metadataPath = path.resolve(
    process.cwd(),
    "data/verified-college-metadata.json"
  );
  const metadataBySlug = fs.existsSync(metadataPath)
    ? JSON.parse(fs.readFileSync(metadataPath, "utf8")).colleges ?? {}
    : undefined;

  const aggregated = aggregateAndBuildCsvRecords(
    normalizedCandidates,
    metadataBySlug
  );
  const csvText = serializeCutoffsToCsv(aggregated);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, csvText, "utf8");

  const collegesCount = new Set(aggregated.map((r) => r.college_slug)).size;
  const uniquePrograms = new Map();
  for (const r of aggregated) {
    uniquePrograms.set(`${r.college_slug}|${r.branch_code}`, r);
  }
  const programsCount = uniquePrograms.size;
  const feeVerifiedCount = [...uniquePrograms.values()].filter(
    (r) => r.annual_fee !== ""
  ).length;
  const pkgVerifiedCount = [...uniquePrograms.values()].filter(
    (r) => r.average_package !== "" || r.highest_package !== ""
  ).length;

  console.log("\nDTE MP PDF Parser Summary:");
  console.log(`  Output CSV:                    ${outPath}`);
  console.log(`  Colleges matched:              ${collegesCount}`);
  console.log(`  Programmes matched:            ${programsCount}`);
  console.log(
    `  Programmes with verified fee:  ${feeVerifiedCount}/${programsCount}`
  );
  console.log(
    `  Programmes with verified pkg:  ${pkgVerifiedCount}/${programsCount}`
  );
  console.log(`  Aggregated CSV rows written:   ${aggregated.length}`);
  console.log(`  Raw table rows scanned:        ${counters.totalExtractedRows}`);
  console.log(`  Matched target college rows:   ${counters.matchedCollegeRows}`);
  console.log(
    `  Skipped (non-target branch):   ${counters.skippedNonCoreBranch}`
  );
  console.log(
    `  Skipped (sub-pool/special):    ${counters.skippedSpecialQuotaOrPool}`
  );
  console.log(
    `  Skipped (NP/10%-weightage):    ${counters.skippedNationalPlayerOrDecimal}`
  );
  console.log(`  Skipped (malformed row):       ${counters.skippedMalformedRow}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
