import { test } from "vitest";
import assert from "node:assert/strict";
import {
  buildBacktestPairsFromPrograms,
  runCutoffBacktest,
  sweepBacktestThresholds,
  type BacktestProgramSource,
} from "@/lib/recommendation-engine/backtest";

test("buildBacktestPairsFromPrograms pairs matching (category, quota, seatPool, rankType) across years cleanly", () => {
  const programs: BacktestProgramSource[] = [
    {
      id: "prog-sgsits-cse",
      branchCode: "CSE",
      branchName: "Computer Science Engineering",
      degree: "B.Tech",
      annualFee: 95000,
      averagePackage: 11.2,
      college: {
        name: "SGSITS Indore",
        slug: "sgsits-indore",
        city: "Indore",
        state: "Madhya Pradesh",
        type: "AUTONOMOUS",
      },
      cutoffs: [
        {
          year: 2024,
          round: 1,
          category: "GENERAL",
          quota: "MP_DOMICILE",
          seatPool: "OPEN",
          rankType: "CRL",
          closingRank: 13500,
        },
        {
          year: 2025,
          round: 1,
          category: "GENERAL",
          quota: "MP_DOMICILE",
          seatPool: "OPEN",
          rankType: "CRL",
          closingRank: 12000,
        },
        // Mismatched seat pool in 2025 only — must not pair against OPEN 2024
        {
          year: 2025,
          round: 1,
          category: "GENERAL",
          quota: "MP_DOMICILE",
          seatPool: "FEMALE",
          rankType: "CRL",
          closingRank: 18000,
        },
      ],
    },
  ];

  const pairs = buildBacktestPairsFromPrograms(programs, 2024, 2025);
  assert.equal(pairs.length, 1);
  assert.equal(pairs[0].baseClosingRank, 13500);
  assert.equal(pairs[0].targetClosingRank, 12000);
  assert.equal(pairs[0].seatPool, "OPEN");
});

test("runCutoffBacktest computes exact per-band hit rates, false-optimism rate, and threshold sweep metrics", () => {
  const stablePair = {
    programId: "p-stable",
    collegeName: "LNCT Bhopal",
    collegeSlug: "lnct-bhopal",
    city: "Bhopal",
    state: "Madhya Pradesh",
    collegeType: "PRIVATE",
    branchCode: "CSE" as const,
    branchName: "Computer Science Engineering",
    degree: "B.Tech",
    annualFee: 120000,
    averagePackage: 5.2,
    category: "GENERAL" as const,
    quota: "MP_DOMICILE" as const,
    seatPool: "OPEN" as const,
    rankType: "CRL" as const,
    baseYear: 2024,
    baseRound: 1,
    baseClosingRank: 10000,
    targetYear: 2025,
    targetRound: 1,
    // Cutoff tightened to 8000 -> SAFE probe 8500 misses (false optimism!), 5000/6500/7800 hit
    targetClosingRank: 8000,
  };

  const relaxedPair = {
    ...stablePair,
    programId: "p-relaxed",
    collegeName: "TIT Bhopal",
    collegeSlug: "tit-bhopal",
    category: "OBC" as const,
    baseClosingRank: 10000,
    // Cutoff relaxed to 11000 -> SAFE & TARGET hit 100%, DREAM 10500 hits
    targetClosingRank: 11000,
  };

  const uncalibratedReport = runCutoffBacktest([stablePair, relaxedPair], {
    thresholds: { safeFactor: 0.85, dreamFactor: 1.25 },
  });
  assert.equal(uncalibratedReport.pairCount, 2);
  // 9 probes per pair * 2 = 18 samples
  assert.equal(uncalibratedReport.sampleCount, 18);
  // Mean shift: (-20% + +10%) / 2 = -5%
  assert.equal(uncalibratedReport.meanYoyClosingShiftPct, -5);

  // Under uncalibrated 0.85 safeFactor: 5000, 6500, 7800, 8500 -> 7/8 admitted = 87.5%
  assert.equal(uncalibratedReport.byBand.SAFE.count, 8);
  assert.equal(uncalibratedReport.byBand.SAFE.admittedCount, 7);
  assert.equal(uncalibratedReport.byBand.SAFE.hitRatePct, 87.5);
  assert.equal(uncalibratedReport.byBand.SAFE.falseOptimismPct, 12.5);
  assert.equal(uncalibratedReport.isMonotonic, true);
  assert.equal(uncalibratedReport.byCategory.GENERAL?.safeHitRatePct, 75);
  assert.equal(uncalibratedReport.byCategory.OBC?.safeHitRatePct, 100);

  // Calibrated default thresholds (0.80 / 1.25) eliminate the 8500 SAFE false-positive
  const calibratedDefaultReport = runCutoffBacktest([stablePair, relaxedPair]);
  assert.equal(calibratedDefaultReport.byBand.SAFE.hitRatePct, 100);
  assert.equal(calibratedDefaultReport.byBand.SAFE.falseOptimismPct, 0);

  // Sweep comparison confirms tightening safeFactor to 0.78 also keeps 100% SAFE hit rate
  const [strictReport, looseReport] = sweepBacktestThresholds([stablePair], [
    { safeFactor: 0.78, dreamFactor: 1.25 },
    { safeFactor: 0.85, dreamFactor: 1.25 },
  ]);
  assert.equal(strictReport.byBand.SAFE.hitRatePct, 100);
  assert.equal(looseReport.byBand.SAFE.hitRatePct, 75);
});
