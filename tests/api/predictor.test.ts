import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  findPredictorPrograms: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {},
}));

vi.mock("@/lib/queries/v1-cutoffs", async () => {
  const actual = await vi.importActual<typeof import("@/lib/queries/v1-cutoffs")>(
    "@/lib/queries/v1-cutoffs"
  );
  return {
    ...actual,
    findPredictorPrograms: mocks.findPredictorPrograms,
  };
});

import { POST } from "@/app/api/predictor/route";

function makePredictorRequest(body: unknown) {
  return new NextRequest("http://localhost:3000/api/predictor", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/predictor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findPredictorPrograms.mockResolvedValue([
      {
        id: "prog-sgsits-cse",
        branchCode: "CSE",
        branchName: "Computer Science & Engineering",
        degree: "B.Tech",
        examAccepted: "JEE_MAIN",
        annualFee: 95000,
        averagePackage: 11.2,
        highestPackage: 44.5,
        college: {
          id: "col-sgsits",
          name: "SGSITS Indore",
          slug: "sgsits-indore",
          city: "Indore",
          state: "Madhya Pradesh",
          type: "GOVERNMENT_AIDED",
        },
        cutoffs: [
          {
            year: 2025,
            round: 1,
            closingRank: 24500,
            quota: "MP_DOMICILE",
            seatPool: "OPEN",
            rankType: "CRL",
            source: { confidence: "VERIFIED", title: "DTE MP", url: "https://dte.mponline.gov.in" },
          },
        ],
      },
      {
        id: "prog-lnct-cse",
        branchCode: "CSE",
        branchName: "Computer Science Engineering",
        degree: "B.Tech",
        examAccepted: "JEE_MAIN",
        annualFee: 120000,
        averagePackage: 5.2,
        highestPackage: 22.0,
        college: {
          id: "col-lnct",
          name: "LNCT Bhopal",
          slug: "lnct-bhopal",
          city: "Bhopal",
          state: "Madhya Pradesh",
          type: "PRIVATE",
        },
        cutoffs: [
          {
            year: 2025,
            round: 1,
            closingRank: 45000,
            quota: "MP_DOMICILE",
            seatPool: "OPEN",
            rankType: "CRL",
            source: { confidence: "DEMO", title: "Demo", url: null },
          },
        ],
      },
    ]);
  });

  test("returns 400 on invalid JSON body", async () => {
    const res = await POST(makePredictorRequest("broken{json"));
    expect(res.status).toBe(400);
  });

  test("returns 400 when duplicate branches or non-positive rank are provided", async () => {
    const dupRes = await POST(
      makePredictorRequest({
        rank: 25000,
        preferredBranches: ["CSE", "CSE"],
        priority: "BALANCED",
      })
    );
    expect(dupRes.status).toBe(400);

    const negRes = await POST(
      makePredictorRequest({
        rank: 0,
        preferredBranches: ["CSE"],
        priority: "BALANCED",
      })
    );
    expect(negRes.status).toBe(400);
  });

  test("returns structured band recommendations, true-100 scores, and defaults to MP_DOMICILE OPEN pool", async () => {
    const res = await POST(
      makePredictorRequest({
        rank: 42000,
        preferredBranches: ["CSE"],
        preferredCity: "Bhopal",
        maxAnnualFee: 125000,
        priority: "BALANCED",
        category: "GENERAL",
      })
    );

    expect(res.status).toBe(200);
    expect(mocks.findPredictorPrograms).toHaveBeenCalledWith(
      expect.anything(),
      ["CSE"],
      "GENERAL",
      { quota: "MP_DOMICILE", seatPool: "OPEN" }
    );

    const json = await res.json();
    expect(json.counts.target).toBe(1);
    expect(json.recommendations.target[0].programmeId).toBe("prog-lnct-cse");
    expect(json.recommendations.target[0].finalScore).toBe(89);
    expect(json.category).toBe("GENERAL");
    expect(json.quota).toBe("MP_DOMICILE");
    expect(json.seatPool).toBe("OPEN");
  });

  test("forwards explicit seatPool and quota cleanly without fallback", async () => {
    const res = await POST(
      makePredictorRequest({
        rank: 42000,
        preferredBranches: ["CSE"],
        priority: "BALANCED",
        category: "OBC",
        quota: "ALL_INDIA",
        seatPool: "FEMALE",
      })
    );

    expect(res.status).toBe(200);
    expect(mocks.findPredictorPrograms).toHaveBeenCalledWith(
      expect.anything(),
      ["CSE"],
      "OBC",
      { quota: "ALL_INDIA", seatPool: "FEMALE" }
    );
    const json = await res.json();
    expect(json.poolNotice).toMatch(/FEMALE-pool cutoffs without cross-pool fallback/i);
  });
});
