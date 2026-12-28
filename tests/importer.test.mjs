import test from "node:test";
import assert from "node:assert/strict";
import { parseCsv } from "../lib/import/csv-parser.ts";
import { parseAndValidateCutoffCsv } from "../lib/import/cutoff-row.ts";

const HEADER =
  "college_name,college_slug,city,state,college_type,branch_code,branch_name,degree,duration_years,exam_accepted,annual_fee,average_package,highest_package,placement_year,counselling_authority,year,round,category,quota,seat_pool,rank_type,opening_rank,closing_rank,source_title,source_url,source_type,confidence,source_sha256,source_downloaded_at,source_notes";

const SAMPLE_HASH =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

test("parseCsv handles BOM, quoted commas, and escaped double quotes", () => {
  const csv = `\uFEFFname,note\r\n"SGSITS, Indore","Quoted ""value"" here"\r\n`;
  const parsed = parseCsv(csv);
  assert.deepEqual(parsed.headers, ["name", "note"]);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].data.name, "SGSITS, Indore");
  assert.equal(parsed.rows[0].data.note, 'Quoted "value" here');
});

test("parseCsv rejects mismatched column counts with line numbers", () => {
  const csv = `a,b,c\n1,2\n`;
  assert.throws(() => parseCsv(csv), /line 2: expected 3 columns, found 2/i);
});

test("parseAndValidateCutoffCsv allows same category across distinct seat pools and quotas", () => {
  const csv = [
    HEADER,
    `"SGSITS Indore",sgsits-indore,Indore,Madhya Pradesh,AUTONOMOUS,CSE,"Computer Science Engineering",B.Tech,4,JEE_MAIN,95000,8.5,32.0,2024,DTE MP,2024,1,GENERAL,MP_DOMICILE,OPEN,CRL,6500,12000,"DTE MP 2024 R1 Cutoff",https://dte.mponline.gov.in/2024-r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,${SAMPLE_HASH},2026-11-30T15:00:00Z,"MP Open"`,
    `"SGSITS Indore",sgsits-indore,Indore,Madhya Pradesh,AUTONOMOUS,CSE,"Computer Science Engineering",B.Tech,4,JEE_MAIN,95000,8.5,32.0,2024,DTE MP,2024,1,GENERAL,MP_DOMICILE,FEMALE,CRL,8000,15500,"DTE MP 2024 R1 Cutoff",https://dte.mponline.gov.in/2024-r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,${SAMPLE_HASH},2026-11-30T15:00:00Z,"MP Female"`,
    `"SGSITS Indore",sgsits-indore,Indore,Madhya Pradesh,AUTONOMOUS,CSE,"Computer Science Engineering",B.Tech,4,JEE_MAIN,95000,8.5,32.0,2024,DTE MP,2024,1,GENERAL,ALL_INDIA,OPEN,CRL,5000,9800,"DTE MP 2024 R1 Cutoff",https://dte.mponline.gov.in/2024-r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,${SAMPLE_HASH},2026-11-30T15:00:00Z,"All India"`,
    `"SGSITS Indore",sgsits-indore,Indore,Madhya Pradesh,AUTONOMOUS,CSE,"Computer Science Engineering",B.Tech,4,JEE_MAIN,95000,8.5,32.0,2024,DTE MP,2025,1,OBC,MP_DOMICILE,OPEN,CATEGORY,3000,7200,"DTE MP 2025 R1 Cutoff",https://dte.mponline.gov.in/2025-r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,${SAMPLE_HASH},2026-11-30T15:00:00Z,"OBC category rank"`,
  ].join("\n");

  const result = parseAndValidateCutoffCsv(csv);
  assert.equal(result.summary.totalRows, 4);
  assert.equal(result.summary.colleges, 1);
  assert.equal(result.summary.programs, 1);
  assert.deepEqual(result.summary.years, [2024, 2025]);
  assert.deepEqual(result.summary.categories, ["GENERAL", "OBC"]);
  assert.deepEqual(result.summary.quotas, ["ALL_INDIA", "MP_DOMICILE"]);
  assert.deepEqual(result.summary.seatPools, ["FEMALE", "OPEN"]);
});

test("parseAndValidateCutoffCsv enforces opening_rank <= closing_rank, VERIFIED source_url, and valid SHA-256", () => {
  const badRankCsv = [
    HEADER,
    `LNCT Bhopal,lnct-bhopal,Bhopal,,PRIVATE,CSE,Computer Science Engineering,,,JEE_MAIN,,,,,,2025,1,GENERAL,MP_DOMICILE,OPEN,CRL,50000,45000,DTE MP Cutoff,https://dte.mponline.gov.in/r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,,,`,
  ].join("\n");
  assert.throws(
    () => parseAndValidateCutoffCsv(badRankCsv),
    /opening_rank must be less than or equal to closing_rank/i
  );

  const missingUrlCsv = [
    HEADER,
    `LNCT Bhopal,lnct-bhopal,Bhopal,,PRIVATE,CSE,Computer Science Engineering,,,JEE_MAIN,,,,,,2025,1,GENERAL,MP_DOMICILE,OPEN,CRL,30000,45000,DTE MP Cutoff,,OFFICIAL_COUNSELLING,VERIFIED,,,`,
  ].join("\n");
  assert.throws(
    () => parseAndValidateCutoffCsv(missingUrlCsv),
    /source_url is required when confidence is VERIFIED/i
  );

  const badShaCsv = [
    HEADER,
    `LNCT Bhopal,lnct-bhopal,Bhopal,,PRIVATE,CSE,Computer Science Engineering,,,JEE_MAIN,,,,,,2025,1,GENERAL,MP_DOMICILE,OPEN,CRL,30000,45000,DTE MP Cutoff,https://dte.mponline.gov.in/r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,not-a-sha256,,`,
  ].join("\n");
  assert.throws(
    () => parseAndValidateCutoffCsv(badShaCsv),
    /64-character hex SHA-256/i
  );
});

test("parseAndValidateCutoffCsv rejects duplicate cutoff keys and conflicting college metadata", () => {
  const dupCsv = [
    HEADER,
    `LNCT Bhopal,lnct-bhopal,Bhopal,,PRIVATE,CSE,Computer Science Engineering,,,JEE_MAIN,,,,,,2025,1,GENERAL,MP_DOMICILE,OPEN,CRL,30000,45000,DTE MP,https://dte.mponline.gov.in/r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,,,`,
    `LNCT Bhopal,lnct-bhopal,Bhopal,,PRIVATE,CSE,Computer Science Engineering,,,JEE_MAIN,,,,,,2025,1,GENERAL,MP_DOMICILE,OPEN,CRL,31000,46000,DTE MP,https://dte.mponline.gov.in/r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,,,`,
  ].join("\n");
  assert.throws(
    () => parseAndValidateCutoffCsv(dupCsv),
    /duplicate cutoff entry/i
  );

  const conflictCsv = [
    HEADER,
    `LNCT Bhopal,lnct-bhopal,Bhopal,,PRIVATE,CSE,Computer Science Engineering,,,JEE_MAIN,,,,,,2025,1,GENERAL,MP_DOMICILE,OPEN,CRL,30000,45000,DTE MP,https://dte.mponline.gov.in/r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,,,`,
    `LNCT Bhopal,lnct-bhopal,Indore,,PRIVATE,AIML,AI & ML,,,JEE_MAIN,,,,,,2025,1,GENERAL,MP_DOMICILE,OPEN,CRL,40000,55000,DTE MP,https://dte.mponline.gov.in/r1.pdf,OFFICIAL_COUNSELLING,VERIFIED,,,`,
  ].join("\n");
  assert.throws(
    () => parseAndValidateCutoffCsv(conflictCsv),
    /conflicting college metadata/i
  );
});
