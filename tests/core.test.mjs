import test from "node:test";
import assert from "node:assert/strict";
import { calculateMatch } from "../lib/recommendation-engine/calculate-match.ts";
import {
  formatFee,
  formatPackage,
  isSafeHttpUrl,
} from "../lib/formatters.ts";
import {
  checkMemoryRateLimit,
  checkRateLimit,
  extractClientIp,
} from "../lib/rate-limit.ts";

function makeProg(overrides = {}) {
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

test("calculateMatch classifies SAFE, TARGET, DREAM, and excludes > 125%", () => {
  // closingRank = 10000 -> safeThreshold = 8500, dreamLimit = 12500
  const base = makeProg({ closingRank: 10000 });

  const safeRes = calculateMatch([base], {
    rank: 8500,
    preferredBranches: ["CSE"],
    priority: "BALANCED",
  });
  assert.equal(safeRes.safe.length, 1);
  assert.equal(safeRes.safe[0].chanceBand, "SAFE");

  const targetRes = calculateMatch([base], {
    rank: 8501,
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

test("calculateMatch matches LNCT Bhopal CSE target dossier score (86/100)", () => {
  const res = calculateMatch([makeProg()], {
    rank: 42000, // > 38250 (85%) and <= 45000 -> TARGET (28)
    preferredBranches: ["CSE"], // 1st pref (25)
    preferredCity: "Bhopal", // exact city (10)
    maxAnnualFee: 125000, // within fee (15)
    priority: "BALANCED", // bonus 0
  });

  assert.equal(res.target.length, 1);
  const rec = res.target[0];
  assert.equal(rec.finalScore, 86);
  assert.deepEqual(rec.scoreBreakdown, {
    cutoffFit: 28,
    branchFit: 25,
    budgetFit: 15,
    locationFit: 10,
    placementFit: 7,
    sourceTrust: 1,
    priorityBonus: 0,
  });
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

test("calculateMatch applies priority bonus, clamps finalScore to 100, and sorts tie-breakers", () => {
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
    sourceConfidence: "VERIFIED",
  });

  const res = calculateMatch([p1, p2], {
    rank: 20000, // SAFE (35)
    preferredBranches: ["CSE"], // 1st (25)
    preferredCity: "Bhopal", // match (10)
    maxAnnualFee: 100000, // within (15)
    priority: "PLACEMENTS", // >= 6L -> +5
  });

  // Raw = 35 + 25 + 15 + 10 + 10 + 5 + 5 = 105 -> clamped to 100
  assert.equal(res.safe.length, 2);
  assert.equal(res.safe[0].finalScore, 100);
  // Lower annualFee sorts first on equal score
  assert.equal(res.safe[0].programmeId, "p2");
  assert.equal(res.safe[1].programmeId, "p1");
});

test("formatters format fees, packages, and validate safe HTTP(S) URLs", () => {
  assert.equal(formatFee(120000), "₹1.20L");
  assert.equal(formatFee(45000), "₹45K");
  assert.equal(formatFee(500), "₹500");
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

  const fallbackRes = await checkRateLimit(key, 2, 60_000, {
    upstashUrl: "https://example.upstash.io",
    upstashToken: "test-token",
    fetchImpl: async () => new Response("error", { status: 503 }),
  });
  assert.equal(fallbackRes.backend, "memory");
  assert.equal(fallbackRes.allowed, true);
});

