import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  revalidateCatalog: vi.fn(),
  collegeFindMany: vi.fn(),
  collegeFindUnique: vi.fn(),
  collegeCreate: vi.fn(),
  programFindUnique: vi.fn(),
  cutoffFindUnique: vi.fn(),
  cutoffCount: vi.fn(),
  cutoffCreate: vi.fn(),
  cutoffUpdate: vi.fn(),
  dataSourceCreate: vi.fn(),
  dataSourceUpdate: vi.fn(),
}));

vi.mock("@/auth", () => ({
  auth: mocks.auth,
}));

vi.mock("@/lib/cache-invalidation", () => ({
  CATALOG_CACHE_TAG: "catalog",
  revalidateCatalog: mocks.revalidateCatalog,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    college: {
      findMany: mocks.collegeFindMany,
      findUnique: mocks.collegeFindUnique,
      create: mocks.collegeCreate,
    },
    program: {
      findUnique: mocks.programFindUnique,
    },
    cutoff: {
      findUnique: mocks.cutoffFindUnique,
    },
    $transaction: async (
      fn: (tx: {
        cutoff: {
          count: typeof mocks.cutoffCount;
          create: typeof mocks.cutoffCreate;
          update: typeof mocks.cutoffUpdate;
        };
        dataSource: {
          create: typeof mocks.dataSourceCreate;
          update: typeof mocks.dataSourceUpdate;
        };
      }) => Promise<unknown>
    ) =>
      fn({
        cutoff: {
          count: mocks.cutoffCount,
          create: mocks.cutoffCreate,
          update: mocks.cutoffUpdate,
        },
        dataSource: {
          create: mocks.dataSourceCreate,
          update: mocks.dataSourceUpdate,
        },
      }),
  },
}));

import { GET as ADMIN_COLLEGES_GET } from "@/app/api/admin/colleges/route";
import { POST as ADMIN_CUTOFFS_POST } from "@/app/api/admin/cutoffs/route";
import { PATCH as ADMIN_CUTOFF_PATCH } from "@/app/api/admin/cutoffs/[id]/route";

function adminReq(url: string, method: string, body: unknown) {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Admin APIs & RBAC", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({
      user: { id: "admin-1", role: "ADMIN" },
    });
    mocks.programFindUnique.mockResolvedValue({ id: "prog-1" });
    mocks.cutoffFindUnique.mockResolvedValue(null);
    mocks.dataSourceCreate.mockResolvedValue({ id: "ds-new" });
    mocks.cutoffCreate.mockResolvedValue({ id: "cut-new", sourceId: "ds-new" });
  });

  test("returns 401 for anonymous requests and 403 for STUDENT role", async () => {
    mocks.auth.mockResolvedValueOnce(null);
    expect((await ADMIN_COLLEGES_GET()).status).toBe(401);

    mocks.auth.mockResolvedValueOnce({
      user: { id: "student-1", role: "STUDENT" },
    });
    expect((await ADMIN_COLLEGES_GET()).status).toBe(403);

    mocks.auth.mockResolvedValueOnce({
      user: { id: "student-1", role: "STUDENT" },
    });
    const postRes = await ADMIN_CUTOFFS_POST(
      adminReq("http://localhost/api/admin/cutoffs", "POST", {})
    );
    expect(postRes.status).toBe(403);
  });

  test("rejects openingRank > closingRank with 400 on POST /api/admin/cutoffs", async () => {
    const res = await ADMIN_CUTOFFS_POST(
      adminReq("http://localhost/api/admin/cutoffs", "POST", {
        programId: "prog-1",
        year: 2025,
        round: 1,
        category: "GENERAL",
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        rankType: "CRL",
        openingRank: 50000,
        closingRank: 40000,
        sourceTitle: "DTE MP 2025",
        sourceType: "OFFICIAL_COUNSELLING",
        confidence: "VERIFIED",
        sourceUrl: "https://dte.mponline.gov.in/sample.pdf",
      })
    );

    expect(res.status).toBe(400);
    expect(mocks.cutoffCreate).not.toHaveBeenCalled();
    expect(mocks.revalidateCatalog).not.toHaveBeenCalled();
  });

  test("ADMIN POST /api/admin/cutoffs creates cutoff with DataSource and revalidates catalog", async () => {
    const res = await ADMIN_CUTOFFS_POST(
      adminReq("http://localhost/api/admin/cutoffs", "POST", {
        programId: "prog-1",
        year: 2025,
        round: 1,
        category: "GENERAL",
        quota: "MP_DOMICILE",
        seatPool: "OPEN",
        rankType: "CRL",
        openingRank: 20000,
        closingRank: 35000,
        sourceTitle: "DTE MP 2025 R1",
        sourceType: "OFFICIAL_COUNSELLING",
        confidence: "VERIFIED",
        sourceUrl: "https://dte.mponline.gov.in/sample.pdf",
      })
    );

    expect(res.status).toBe(201);
    expect(mocks.dataSourceCreate).toHaveBeenCalledTimes(1);
    expect(mocks.cutoffCreate).toHaveBeenCalledTimes(1);
    expect(mocks.revalidateCatalog).toHaveBeenCalledTimes(1);
  });

  test("PATCH /api/admin/cutoffs/[id] clones shared DataSource instead of mutating sibling cutoffs", async () => {
    mocks.cutoffFindUnique.mockResolvedValueOnce({
      id: "cut-1",
      programId: "prog-1",
      year: 2025,
      round: 1,
      category: "GENERAL",
      quota: "MP_DOMICILE",
      seatPool: "OPEN",
      openingRank: 20000,
      closingRank: 35000,
      sourceId: "ds-shared",
      source: {
        id: "ds-shared",
        title: "Shared PDF",
        url: "https://dte.mponline.gov.in/shared.pdf",
        sourceType: "OFFICIAL_COUNSELLING",
        academicYear: "2025",
        confidence: "VERIFIED",
        notes: null,
      },
    });
    mocks.cutoffCount.mockResolvedValueOnce(4);
    mocks.dataSourceCreate.mockResolvedValueOnce({ id: "ds-cloned" });
    mocks.cutoffUpdate.mockResolvedValueOnce({
      id: "cut-1",
      closingRank: 36000,
      sourceId: "ds-cloned",
    });

    const res = await ADMIN_CUTOFF_PATCH(
      adminReq("http://localhost/api/admin/cutoffs/cut-1", "PATCH", {
        closingRank: 36000,
        sourceTitle: "Corrected PDF Note",
      }),
      { params: Promise.resolve({ id: "cut-1" }) }
    );

    expect(res.status).toBe(200);
    expect(mocks.dataSourceCreate).toHaveBeenCalledTimes(1);
    expect(mocks.dataSourceUpdate).not.toHaveBeenCalled();
    expect(mocks.cutoffUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "cut-1" },
        data: expect.objectContaining({ sourceId: "ds-cloned", closingRank: 36000 }),
      })
    );
    expect(mocks.revalidateCatalog).toHaveBeenCalledTimes(1);
  });
});
