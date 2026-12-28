import { test } from "vitest";
import assert from "node:assert/strict";
import {
  calculateMatch,
  PRIORITY_WEIGHTS,
  type Priority,
  type ProgrammeForScoring,
} from "@/lib/recommendation-engine/calculate-match";
import {
  formatFee,
  formatPackage,
  isSafeHttpUrl,
} from "@/lib/formatters";
import {
  checkMemoryRateLimit,
  checkRateLimit,
  extractClientIp,
} from "@/lib/rate-limit";

function makeProg(
  overrides: Partial<ProgrammeForScoring> = {}
): ProgrammeForScoring {
  return {
    id: "prog-1",
    branchCode: "CSE",
    branchName: "Computer Science Engineering",
    degree: "B.Tech",
    annualFee: 120000,
    averagePackage: 5.2,
    college: {
      id: "col-1",
      name: "LNCT Bhopal",
      slug: "lnct-bhopal",
      city: "Bhopal",
      state: "Madhya Pradesh",
      type: "PRIVATE",
    },
    closingRank: 45000,
    sourceConfidence: "DEMO",
    ...overrides,
  };
}

test("all priority weight profiles sum strictly to 100 points", () => {
  for (const [priority, weights] of Object.entries(PRIORITY_WEIGHTS)) {
    const sum =
      weights.cutoffFit +
      weights.branchFit +
      weights.budgetFit +
      weights.locationFit +
      weights.placementFit;
    assert.equal(sum, 100, `Priority ${priority} weights must sum to 100`);
  }
});

test("calculateMatch classifies SAFE (<=0.80x), TARGET, DREAM (<=1.25x), and excludes > 125%", () => {
  const base = makeProg({ closingRank: 10000 });

  const safeRes = calculateMatch([base], {
    rank: 8000,
    preferredBranches: ["CSE"],
    priority: "BALANCED",
  });
  assert.equal(safeRes.safe.length, 1);
  assert.equal(safeRes.safe[0].chanceBand, "SAFE");

  const targetRes = calculateMatch([base], {
    rank: 8001,
    preferredBranches: ["CSE"],
    priority: "BALANCED",
  });
  assert.equal(targetRes.target.length, 1);
  assert.equal(targetRes.target[0].chanceBand, "TARGET");

  const dreamRes = calculateMatch([base], {
    rank: 12500,
    preferredBranches: ["CSE"],
    priority: "BALANCED",
  });
  assert.equal(dreamRes.dream.length, 1);
  assert.equal(dreamRes.dream[0].chanceBand, "DREAM");

  const excludedRes = calculateMatch([base], {
    rank: 12501,
    preferredBranches: ["CSE"],
    priority: "BALANCED",
  });
  assert.equal(excludedRes.safe.length, 0);
  assert.equal(excludedRes.target.length, 0);
  assert.equal(excludedRes.dream.length, 0);
});

test("calculateMatch produces exact true-100 breakdown for LNCT Bhopal CSE target dossier (89/100)", () => {
  const res = calculateMatch([makeProg()], {
    rank: 42000,
    preferredBranches: ["CSE"],
    preferredCity: "Bhopal",
    maxAnnualFee: 125000,
    priority: "BALANCED",
  });

  assert.equal(res.target.length, 1);
  const rec = res.target[0];
  assert.equal(rec.finalScore, 89);
  assert.deepEqual(rec.scoreBreakdown, {
    cutoffFit: 32,
    branchFit: 25,
    budgetFit: 15,
    locationFit: 10,
    placementFit: 7,
  });
  assert.equal(rec.sourceConfidence, "DEMO");
  assert.equal("sourceTrust" in rec.scoreBreakdown, false);
});

test("calculateMatch applies 10% budget tolerance warning and excludes > 110%", () => {
  const prog = makeProg({ annualFee: 110000 });

  const tolerance = calculateMatch([prog], {
    rank: 30000,
    preferredBranches: ["CSE"],
    maxAnnualFee: 100000,
    priority: "BALANCED",
  });
  assert.equal(tolerance.safe.length, 1);
  assert.equal(tolerance.safe[0].scoreBreakdown.budgetFit, 6);
  assert.equal(tolerance.safe[0].warnings.length, 1);

  const tooExpensive = calculateMatch(
    [makeProg({ annualFee: 110001 })],
    {
      rank: 30000,
      preferredBranches: ["CSE"],
      maxAnnualFee: 100000,
      priority: "BALANCED",
    }
  );
  assert.equal(tooExpensive.safe.length, 0);
});

test("calculateMatch reweights priorities cleanly within 100 without clamping and sorts tie-breakers", () => {
  const p1 = makeProg({
    id: "p1",
    annualFee: 90000,
    averagePackage: 8.5,
    closingRank: 50000,
    sourceConfidence: "VERIFIED",
  });
  const p2 = makeProg({
    id: "p2",
    annualFee: 45000,
    averagePackage: 8.5,
    closingRank: 50000,
    sourceConfidence: "DEMO",
  });

  for (const priority of [
    "BALANCED",
    "PLACEMENTS",
    "LOW_FEES",
    "BRANCH_FIRST",
  ] as Priority[]) {
    const res = calculateMatch([p1, p2], {
      rank: 20000,
      preferredBranches: ["CSE"],
      preferredCity: "Bhopal",
      maxAnnualFee: 100000,
      priority,
    });
    assert.equal(res.safe.length, 2);
    for (const rec of res.safe) {
      const breakdownSum =
        rec.scoreBreakdown.cutoffFit +
        rec.scoreBreakdown.branchFit +
        rec.scoreBreakdown.budgetFit +
        rec.scoreBreakdown.locationFit +
        rec.scoreBreakdown.placementFit;
      assert.equal(rec.finalScore, breakdownSum);
      assert.ok(rec.finalScore <= 100 && rec.finalScore >= 0);
    }
    // Lower annualFee sorts first when merit scores tie cleanly (confidence is not in score)
    assert.equal(res.safe[0].programmeId, "p2");
    assert.equal(res.safe[1].programmeId, "p1");
  }
});

test("calculateMatch selects latest year Round 1 anchor and surfaces YoY tightening & round swing warnings", () => {
  const multiYearProg = makeProg({
    closingRank: undefined,
    cutoffs: [
      {
        year: 2025,
        round: 1,
        closingRank: 16000,
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        rankType: "CRL",
        sourceConfidence: "VERIFIED",
        sourceTitle: "DTE MP 2025 R1",
        sourceUrl: "https://dte.mponline.gov.in/2025-r1.pdf",
      },
      {
        year: 2025,
        round: 2,
        closingRank: 21000,
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        rankType: "CRL",
        sourceConfidence: "VERIFIED",
      },
      {
        year: 2024,
        round: 1,
        closingRank: 20000,
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        rankType: "CRL",
        sourceConfidence: "VERIFIED",
      },
    ],
  });

  const res = calculateMatch([multiYearProg], {
    rank: 15000,
    preferredBranches: ["CSE"],
    priority: "BALANCED",
  });

  assert.equal(res.target.length, 1);
  const rec = res.target[0];
  assert.equal(rec.closingRank, 16000);
  assert.equal(rec.referenceYear, 2025);
  assert.equal(rec.referenceRound, 1);
  assert.equal(rec.sourceConfidence, "VERIFIED");
  assert.equal(rec.sourceUrl, "https://dte.mponline.gov.in/2025-r1.pdf");
  assert.equal(rec.cutoffHistory.length, 3);
  assert.ok(rec.warnings.some((w) => /Intra-year swing in 2025/i.test(w)));
  assert.ok(rec.warnings.some((w) => /Cutoff tightened 20% vs 2024/i.test(w)));
});

test("formatters format fees, packages, and validate safe HTTP(S) URLs", () => {
  assert.equal(formatFee(120000), "₹1.20L");
  assert.equal(formatPackage(5.2), "₹5.2L");

  assert.equal(isSafeHttpUrl("https://lnct.ac.in"), true);
  assert.equal(isSafeHttpUrl("http://example.com/path"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("data:text/html,<script>"), false);
  assert.equal(isSafeHttpUrl("not-a-url"), false);
  assert.equal(isSafeHttpUrl(null), false);
});

test("extractClientIp extracts first forwarded IP cleanly", () => {
  assert.equal(
    extractClientIp(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" })),
    "203.0.113.5"
  );
  assert.equal(
    extractClientIp(new Headers({ "x-real-ip": "198.51.100.7" })),
    "198.51.100.7"
  );
  assert.equal(extractClientIp(undefined), "unknown");
});

test("checkMemoryRateLimit enforces quota per key and resets after window", () => {
  const key = `test-key-${Date.now()}`;
  const t0 = 1_800_000_000_000;
  assert.equal(checkMemoryRateLimit(key, 2, 60_000, t0).allowed, true);
  assert.equal(checkMemoryRateLimit(key, 2, 60_000, t0 + 1000).allowed, true);
  const blocked = checkMemoryRateLimit(key, 2, 60_000, t0 + 2000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.backend, "memory");
  assert.equal(blocked.retryAfterSeconds, 58);

  assert.equal(checkMemoryRateLimit(`${key}-other`, 2, 60_000, t0).allowed, true);
  assert.equal(checkMemoryRateLimit(key, 2, 60_000, t0 + 60_001).allowed, true);
});

test("checkRateLimit uses Upstash REST when configured and falls back cleanly on error", async () => {
  const key = `test-async-${Date.now()}`;
  let seenUrl = "";

  const upstashRes = await checkRateLimit(key, 3, 60_000, {
    upstashUrl: "https://example.upstash.io",
    upstashToken: "test-token",
    fetchImpl: async (url) => {
      seenUrl = String(url);
      return new Response(
        JSON.stringify([{ result: 4 }, { result: 0 }, { result: 45000 }]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
  });
  assert.equal(seenUrl, "https://example.upstash.io/pipeline");
  assert.equal(upstashRes.backend, "upstash");
  assert.equal(upstashRes.allowed, false);
  assert.equal(upstashRes.retryAfterSeconds, 45);

  const warnSpy = console.warn;
  console.warn = () => undefined;
  try {
    const fallbackRes = await checkRateLimit(key, 2, 60_000, {
      upstashUrl: "https://example.upstash.io",
      upstashToken: "test-token",
      fetchImpl: async () => new Response("error", { status: 503 }),
    });
    assert.equal(fallbackRes.backend, "memory");
    assert.equal(fallbackRes.allowed, true);
  } finally {
    console.warn = warnSpy;
  }
});
