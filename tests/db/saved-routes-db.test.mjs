import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { validateReorderProgramIds } from "../../lib/choice-list.ts";
import { findUserSavedRoutes } from "../../lib/queries/v1-cutoffs.ts";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL must be set when running tests/db/*.test.mjs."
  );
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

test.after(async () => {
  await prisma.$disconnect();
  await pool.end();
});

test("SavedRoute priority ordering, note edits, reorder transaction, and delete compaction persist in PostgreSQL", async () => {
  const email = `test-choicelist-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const user = await prisma.user.create({
    data: {
      name: "ChoiceList Integration Test",
      email,
      passwordHash: "$2a$10$integration.test.placeholder.hash",
    },
  });

  try {
    const programs = await prisma.program.findMany({
      take: 3,
      orderBy: { id: "asc" },
      select: { id: true },
    });
    assert.equal(
      programs.length,
      3,
      "Expected at least 3 seeded programmes in PostgreSQL"
    );

    const [p0, p1, p2] = programs.map((p) => p.id);

    // 1. Sequential appends produce orderIndex 0, 1, 2
    for (const [idx, programId] of [p0, p1, p2].entries()) {
      const created = await prisma.$transaction(async (tx) => {
        const agg = await tx.savedRoute.aggregate({
          where: { userId: user.id },
          _max: { orderIndex: true },
        });
        return tx.savedRoute.create({
          data: {
            userId: user.id,
            programId,
            note: idx === 0 ? "Initial top choice" : null,
            orderIndex: (agg._max.orderIndex ?? -1) + 1,
          },
        });
      });
      assert.equal(created.orderIndex, idx);
    }

    const initial = await findUserSavedRoutes(prisma, user.id);
    assert.deepEqual(
      initial.map((r) => r.programId),
      [p0, p1, p2]
    );
    assert.deepEqual(
      initial.map((r) => r.orderIndex),
      [0, 1, 2]
    );
    assert.equal(initial[0].note, "Initial top choice");

    // 2. Note update persists
    await prisma.savedRoute.update({
      where: {
        userId_programId: { userId: user.id, programId: p1 },
      },
      data: { note: "Backup if hostel is included" },
    });

    // 3. Reorder permutation [p2, p0, p1] persists atomically
    await prisma.$transaction(async (tx) => {
      const existing = await tx.savedRoute.findMany({
        where: { userId: user.id },
        select: { id: true, programId: true },
      });
      const validation = validateReorderProgramIds(
        existing.map((r) => r.programId),
        [p2, p0, p1]
      );
      assert.equal(validation.ok, true);

      const idByProgram = new Map(existing.map((r) => [r.programId, r.id]));
      await Promise.all(
        [p2, p0, p1].map((programId, index) =>
          tx.savedRoute.update({
            where: { id: idByProgram.get(programId) },
            data: { orderIndex: index },
          })
        )
      );
    });

    const reordered = await findUserSavedRoutes(prisma, user.id);
    assert.deepEqual(
      reordered.map((r) => r.programId),
      [p2, p0, p1]
    );
    assert.deepEqual(
      reordered.map((r) => r.orderIndex),
      [0, 1, 2]
    );
    assert.equal(reordered[2].note, "Backup if hostel is included");

    // 4. Delete middle item (p0) and compact remaining orderIndex to [0, 1]
    await prisma.$transaction(async (tx) => {
      const deleted = await tx.savedRoute.deleteMany({
        where: { userId: user.id, programId: p0 },
      });
      assert.equal(deleted.count, 1);

      const remaining = await tx.savedRoute.findMany({
        where: { userId: user.id },
        orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
        select: { id: true, orderIndex: true },
      });

      await Promise.all(
        remaining
          .map((item, idx) => ({ item, idx }))
          .filter(({ item, idx }) => item.orderIndex !== idx)
          .map(({ item, idx }) =>
            tx.savedRoute.update({
              where: { id: item.id },
              data: { orderIndex: idx },
            })
          )
      );
    });

    const afterDelete = await findUserSavedRoutes(prisma, user.id);
    assert.deepEqual(
      afterDelete.map((r) => r.programId),
      [p2, p1]
    );
    assert.deepEqual(
      afterDelete.map((r) => r.orderIndex),
      [0, 1]
    );
  } finally {
    await prisma.savedRoute.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  }
});
