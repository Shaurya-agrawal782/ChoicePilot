import { describe, expect, it } from "vitest";
import {
  aggregateAndBuildCsvRecords,
  extractDteMpPageRows,
  mapDomicileQuota,
  mapDteMpBranch,
  matchTargetCollege,
  parseAllottedCategory,
  serializeCutoffsToCsv,
  type PdfTextItem,
} from "../../lib/import/dte-mp-parser.ts";
import { parseAndValidateCutoffCsv } from "../../lib/import/cutoff-row.ts";

describe("DTE MP PDF parser & normalizer", () => {
  it("extracts wrapped multi-line institute name and 4-line E&TC branch without adjacent contamination", () => {
    const items: PdfTextItem[] = [
      // Header
      { x: 140, y: 690, width: 60, str: "INSTITUTE NAME" },
      { x: 360, y: 680, width: 40, str: "BRANCH" },
      { x: 430, y: 670, width: 50, str: "OPENING RANK" },
      { x: 470, y: 670, width: 50, str: "CLOSING RANK" },
      { x: 520, y: 660, width: 70, str: "ALLOTTED CATEGORY" },

      // Row 908: 4-line E&TC + 2-line institute name
      { x: 334, y: 649, width: 40, str: "Electronics" },
      { x: 52, y: 638, width: 200, str: "Shri G.S. Institute of Technology & Science, Indore (M.P.)" },
      { x: 334, y: 638, width: 14, str: "and" },
      { x: 19, y: 632, width: 14, str: "908" },
      { x: 283, y: 632, width: 22, str: "AIDED" },
      { x: 317, y: 632, width: 5, str: "N" },
      { x: 408, y: 632, width: 25, str: "54285" },
      { x: 448, y: 632, width: 25, str: "54285" },
      { x: 491, y: 632, width: 18, str: "EWS" },
      { x: 543, y: 632, width: 5, str: "Y" },
      { x: 560, y: 632, width: 5, str: "1" },
      { x: 52, y: 626, width: 20, str: "(1952)" },
      { x: 334, y: 626, width: 45, str: "Telecommunic" },
      { x: 334, y: 614, width: 20, str: "ations" },

      // Adjacent Row 909: single-line EI branch must stay isolated
      { x: 52, y: 602, width: 200, str: "Shri G.S. Institute of Technology & Science, Indore (M.P.)" },
      { x: 19, y: 596, width: 14, str: "909" },
      { x: 283, y: 596, width: 22, str: "AIDED" },
      { x: 317, y: 596, width: 5, str: "N" },
      { x: 334, y: 596, width: 10, str: "EI" },
      { x: 408, y: 596, width: 25, str: "62879" },
      { x: 448, y: 596, width: 25, str: "62879" },
      { x: 491, y: 596, width: 18, str: "EWS" },
      { x: 543, y: 596, width: 5, str: "Y" },
      { x: 560, y: 596, width: 5, str: "1" },
      { x: 52, y: 590, width: 20, str: "(1952)" },
    ];

    const res = extractDteMpPageRows(items);
    expect(res.skipped.malformedRow).toBe(0);
    expect(res.rows).toHaveLength(2);

    expect(res.rows[0].instituteName).toBe(
      "Shri G.S. Institute of Technology & Science, Indore (M.P.) (1952)"
    );
    expect(res.rows[0].branchRaw).toBe("Electronics and Telecommunications");
    expect(mapDteMpBranch(res.rows[0].branchRaw)?.code).toBe("EC");
    expect(res.rows[0].openingRank).toBe(54285);
    expect(res.rows[0].closingRank).toBe(54285);

    expect(res.rows[1].branchRaw).toBe("EI");
    expect(mapDteMpBranch(res.rows[1].branchRaw)).toBeNull();
  });

  it("handles 2025 R2 ELIGIBLE CATEGORY, merged rank+category spans, fused private types, and skips NP decimal bonus rows", () => {
    const items: PdfTextItem[] = [
      { x: 140, y: 690, width: 60, str: "INSTITUTE NAME" },
      { x: 350, y: 685, width: 40, str: "BRANCH" },
      { x: 480, y: 665, width: 70, str: "ELIGIBLE CATEGORY" },
      { x: 525, y: 665, width: 70, str: "ALLOTTED CATEGORY" },

      // Merged rank+rank+eligibleCategory span on R2
      { x: 26, y: 600, width: 15, str: "1025" },
      { x: 53, y: 600, width: 190, str: "Lakshmi Narain College of Technology, Bhopal (1994) private" },
      { x: 312, y: 600, width: 5, str: "N" },
      { x: 326, y: 600, width: 15, str: "CSE" },
      { x: 392, y: 600, width: 95, str: "1141969 1179055 SC/X/F" },
      { x: 508, y: 600, width: 32, str: "SC/X/OP" },
      { x: 567, y: 600, width: 5, str: "2" },

      // NATIONALPLAYER 10% weightage row must be skipped
      { x: 26, y: 575, width: 15, str: "1026" },
      { x: 53, y: 575, width: 190, str: "University Institute of Technology RGPV, Bhopal (1986)" },
      { x: 279, y: 575, width: 20, str: "S.F.I." },
      { x: 312, y: 575, width: 5, str: "N" },
      { x: 326, y: 575, width: 12, str: "EC" },
      { x: 375, y: 575, width: 12, str: "10%" },
      { x: 392, y: 575, width: 40, str: "183524.1" },
      { x: 426, y: 575, width: 40, str: "183524.1" },
      { x: 458, y: 575, width: 30, str: "UR/X/F" },
      { x: 508, y: 575, width: 30, str: "UR/X/F" },
      { x: 552, y: 575, width: 5, str: "Y" },
      { x: 567, y: 575, width: 5, str: "1" },
    ];

    const res = extractDteMpPageRows(items);
    expect(res.skipped.nationalPlayerOrDecimal).toBe(1);
    expect(res.skipped.malformedRow).toBe(0);
    expect(res.rows).toHaveLength(1);

    const row = res.rows[0];
    expect(row.instituteType).toBe("private");
    expect(matchTargetCollege(row.instituteName)?.slug).toBe("lnct-bhopal");
    expect(row.openingRank).toBe(1141969);
    expect(row.closingRank).toBe(1179055);
    expect(row.eligibleCategoryRaw).toBe("SC/X/F");
    expect(row.allottedCategoryRaw).toBe("SC/X/OP");
    expect(mapDomicileQuota(row.domicileRaw, row.instituteType)).toBe(
      "MP_DOMICILE"
    );
    expect(parseAllottedCategory(row.allottedCategoryRaw)).toEqual({
      category: "SC",
      seatPool: "OPEN",
    });
  });

  it("maps category, quota, and seat pool rules strictly and skips micro-quotas", () => {
    expect(parseAllottedCategory("UR/X/OP")).toEqual({
      category: "GENERAL",
      seatPool: "OPEN",
    });
    expect(parseAllottedCategory("OBC/X/F")).toEqual({
      category: "OBC",
      seatPool: "FEMALE",
    });
    expect(parseAllottedCategory("EWS")).toEqual({
      category: "EWS",
      seatPool: "OPEN",
    });
    expect(parseAllottedCategory("FW/OP")).toEqual({
      category: "GENERAL",
      seatPool: "TFW",
    });
    expect(parseAllottedCategory("JKM")).toBeNull();
    expect(parseAllottedCategory("UR/NCC/F")).toBeNull();
    expect(parseAllottedCategory("SC/S/OP")).toBeNull();

    expect(mapDomicileQuota("Y", "AIDED")).toBe("MP_DOMICILE");
    expect(mapDomicileQuota("AI", "GOVT")).toBe("ALL_INDIA");
    expect(mapDomicileQuota("", "private")).toBe("MP_DOMICILE");
    expect(mapDomicileQuota("", "GOVT")).toBeNull();
    expect(mapDomicileQuota("N", "GOVT")).toBeNull();
  });

  it("aggregates R2 gender sub-rows with min(openingRank) & max(closingRank) and produces Zod-valid CSV", () => {
    const sampleHash = "a".repeat(64);
    const records = aggregateAndBuildCsvRecords([
      {
        collegeSlug: "lnct-bhopal",
        collegeName: "LNCT Bhopal",
        city: "Bhopal",
        state: "Madhya Pradesh",
        collegeType: "PRIVATE",
        branchCode: "CSE",
        branchName: "Computer Science & Engineering",
        year: 2025,
        round: 2,
        category: "EWS",
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        openingRank: 177297,
        closingRank: 198147,
        officialInstituteName: "Lakshmi Narain College of Technology, Bhopal (1994)",
        officialBranchRaw: "CSE",
        officialAllottedCategory: "EWS",
        officialDomicile: "",
        totalAllotted: 2,
        sourceTitle: "DTE MP 2025 B.Tech Second Round Cutoff",
        sourceUrl: "https://dte.mponline.gov.in/2025-r2.pdf",
        sourceSha256: sampleHash,
        sourceDownloadedAt: "2026-12-28T19:35:59.000Z",
      },
      {
        collegeSlug: "lnct-bhopal",
        collegeName: "LNCT Bhopal",
        city: "Bhopal",
        state: "Madhya Pradesh",
        collegeType: "PRIVATE",
        branchCode: "CSE",
        branchName: "Computer Science & Engineering",
        year: 2025,
        round: 2,
        category: "EWS",
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        openingRank: 88385,
        closingRank: 207316,
        officialInstituteName: "Lakshmi Narain College of Technology, Bhopal (1994)",
        officialBranchRaw: "CSE",
        officialAllottedCategory: "EWS",
        officialDomicile: "",
        totalAllotted: 14,
        sourceTitle: "DTE MP 2025 B.Tech Second Round Cutoff",
        sourceUrl: "https://dte.mponline.gov.in/2025-r2.pdf",
        sourceSha256: sampleHash,
        sourceDownloadedAt: "2026-12-28T19:35:59.000Z",
      },
    ]);

    expect(records).toHaveLength(1);
    expect(records[0].opening_rank).toBe(88385);
    expect(records[0].closing_rank).toBe(207316);
    expect(records[0].rank_type).toBe("CRL");
    expect(records[0].source_notes).toMatch(/Aggregated across 2 R2/);

    const csv = serializeCutoffsToCsv(records);
    const validated = parseAndValidateCutoffCsv(csv);
    expect(validated.rows).toHaveLength(1);
    expect(validated.summary.years[0]).toBe(2025);
  });

  it("merges verified institutional fee and placement overrides by slug and branch", () => {
    const sampleHash = "a".repeat(64);
    const records = aggregateAndBuildCsvRecords(
      [
        {
          collegeSlug: "iet-davv-indore",
          collegeName: "IET DAVV Indore",
          city: "Indore",
          state: "Madhya Pradesh",
          collegeType: "AUTONOMOUS",
          branchCode: "CSE",
          branchName: "Computer Science & Engineering",
          year: 2025,
          round: 1,
          category: "GENERAL",
          quota: "MP_DOMICILE",
          seatPool: "OPEN",
          openingRank: 28000,
          closingRank: 35000,
          officialInstituteName: "Institute of Engineering and Technology, DAVV",
          officialBranchRaw: "COMPUTER SCIENCE",
          officialAllottedCategory: "UR / X OP",
          officialDomicile: "MP",
          totalAllotted: 90,
          sourceTitle: "DTE MP 2025 B.Tech First Round Cutoff",
          sourceUrl: "https://dte.mponline.gov.in/2025-r1.pdf",
          sourceSha256: sampleHash,
          sourceDownloadedAt: "2026-12-28T19:35:59.000Z",
        },
      ],
      {
        "iet-davv-indore": {
          default: {
            annualFee: 97950,
            highestPackage: 22,
            placementYear: "2026",
            notes: "Verified UG brochure fee",
          },
          branches: {
            CSE: { averagePackage: 7.49 },
          },
        },
      }
    );

    expect(records).toHaveLength(1);
    expect(records[0].annual_fee).toBe(97950);
    expect(records[0].average_package).toBe(7.49);
    expect(records[0].highest_package).toBe(22);
    expect(records[0].placement_year).toBe("2026");
    expect(records[0].source_notes).toMatch(/Verified UG brochure fee/);
  });
});
