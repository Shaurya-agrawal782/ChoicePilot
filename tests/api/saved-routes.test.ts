import { beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findUserSavedRoutes: vi.fn(),
  programFindUnique: vi.fn(),
  savedRouteFindUnique: vi.fn(),
  savedRouteUpdate: vi.fn(),
  savedRouteAggregate: vi.fn(),
  savedRouteCreate: vi.fn(),
  savedRouteDeleteMany: vi.fn(),
  savedRouteFindMany: vi.fn(),
}));

vi.mock("@/auth", () => ({
  auth: mocks.auth,
}));

vi.mock("@/lib/queries/v1-cutoffs", () => ({
  findUserSavedRoutes: mocks.findUserSavedRoutes,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    program: { findUnique: mocks.programFindUnique },
    savedRoute: {
      findUnique: mocks.savedRouteFindUnique,
      update: mocks.savedRouteUpdate,
    },
    $transaction: async (
      fn: (tx: {
        savedRoute: {
          findUnique: typeof mocks.savedRouteFindUnique;
          aggregate: typeof mocks.savedRouteAggregate;
          create: typeof mocks.savedRouteCreate;
          deleteMany: typeof mocks.savedRouteDeleteMany;
          findMany: typeof mocks.savedRouteFindMany;
          update: typeof mocks.savedRouteUpdate;
        };
      }) => Promise<unknown>
    ) =>
      fn({
        savedRoute: {
          findUnique: mocks.savedRouteFindUnique,
          aggregate: mocks.savedRouteAggregate,
          create: mocks.savedRouteCreate,
          deleteMany: mocks.savedRouteDeleteMany,
          findMany: mocks.savedRouteFindMany,
          update: mocks.savedRouteUpdate,
        },
      }),
  },
}));

import { DELETE, GET, PATCH, POST } from "@/app/api/saved-routes/route";
import { PATCH as REORDER_PATCH } from "@/app/api/saved-routes/reorder/route";

function jsonReq(url: string, method: string, body: unknown) {
  return new NextRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Saved routes & reorder APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { id: "user-a", role: "STUDENT" } });
    mocks.programFindUnique.mockResolvedValue({ id: "prog-1" });
    mocks.savedRouteFindUnique.mockResolvedValue(null);
    mocks.savedRouteAggregate.mockResolvedValue({ _max: { orderIndex: 0 } });
    mocks.savedRouteCreate.mockResolvedValue({
      id: "sr-new",
      userId: "user-a",
      programId: "prog-1",
      orderIndex: 1,
    });
  });

  test("rejects unauthenticated callers with 401 across all handlers", async () => {
    mocks.auth.mockResolvedValue(null);

    expect((await GET()).status).toBe(401);
    expect(
      (
        await POST(
          jsonReq("http://localhost/api/saved-routes", "POST", {
            programId: "prog-1",
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await PATCH(
          jsonReq("http://localhost/api/saved-routes", "PATCH", {
            programId: "prog-1",
            note: "Backup",
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await DELETE(
          jsonReq("http://localhost/api/saved-routes", "DELETE", {
            programId: "prog-1",
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await REORDER_PATCH(
          jsonReq("http://localhost/api/saved-routes/reorder", "PATCH", {
            programIds: ["prog-1"],
          })
        )
      ).status
    ).toBe(401);
  });

  test("isolates PATCH note edits and DELETE mutations to the authenticated userId", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "user-b", role: "STUDENT" } });
    mocks.savedRouteFindUnique.mockResolvedValueOnce(null);

    const patchRes = await PATCH(
      jsonReq("http://localhost/api/saved-routes", "PATCH", {
        programId: "user-a-prog",
        note: "Attempted hijack",
      })
    );
    expect(patchRes.status).toBe(404);
    expect(mocks.savedRouteFindUnique).toHaveBeenCalledWith({
      where: {
        userId_programId: { userId: "user-b", programId: "user-a-prog" },
      },
    });
    expect(mocks.savedRouteUpdate).not.toHaveBeenCalled();

    mocks.savedRouteDeleteMany.mockResolvedValueOnce({ count: 0 });
    const delRes = await DELETE(
      jsonReq("http://localhost/api/saved-routes", "DELETE", {
        programId: "user-a-prog",
      })
    );
    expect(delRes.status).toBe(200);
    expect(mocks.savedRouteDeleteMany).toHaveBeenCalledWith({
      where: { userId: "user-b", programId: "user-a-prog" },
    });
  });

  test("POST appends at max(orderIndex) + 1", async () => {
    mocks.savedRouteAggregate.mockResolvedValueOnce({ _max: { orderIndex: 2 } });
    const res = await POST(
      jsonReq("http://localhost/api/saved-routes", "POST", {
        programId: "prog-1",
        note: "Target CSE",
      })
    );
    expect(res.status).toBe(200);
    expect(mocks.savedRouteCreate).toHaveBeenCalledWith({
      data: {
        userId: "user-a",
        programId: "prog-1",
        note: "Target CSE",
        orderIndex: 3,
      },
    });
  });

  test("PATCH /api/saved-routes/reorder validates exact permutation and updates orderIndex atomically", async () => {
    mocks.savedRouteFindMany.mockResolvedValue([
      { id: "sr-1", programId: "p1" },
      { id: "sr-2", programId: "p2" },
    ]);

    const badRes = await REORDER_PATCH(
      jsonReq("http://localhost/api/saved-routes/reorder", "PATCH", {
        programIds: ["p1", "foreign-prog"],
      })
    );
    expect(badRes.status).toBe(400);
    expect(mocks.savedRouteUpdate).not.toHaveBeenCalled();

    const okRes = await REORDER_PATCH(
      jsonReq("http://localhost/api/saved-routes/reorder", "PATCH", {
        programIds: ["p2", "p1"],
      })
    );
    expect(okRes.status).toBe(200);
    expect(mocks.savedRouteUpdate).toHaveBeenNthCalledWith(1, {
      where: { id: "sr-2" },
      data: { orderIndex: 0 },
    });
    expect(mocks.savedRouteUpdate).toHaveBeenNthCalledWith(2, {
      where: { id: "sr-1" },
      data: { orderIndex: 1 },
    });
  });
});
