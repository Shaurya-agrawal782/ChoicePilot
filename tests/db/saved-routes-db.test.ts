import { afterAll, test } from "vitest";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { validateReorderProgramIds } from "@/lib/choice-list";
import { resolveGoogleUser } from "@/lib/auth-helpers";
import { findUserSavedRoutes } from "@/lib/queries/v1-cutoffs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error(
    "DATABASE_URL must be set when running tests/db/*.test.ts."
  );
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

afterAll(async () => {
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

    await prisma.savedRoute.update({
      where: {
        userId_programId: { userId: user.id, programId: p1 },
      },
      data: { note: "Backup if hostel is included" },
    });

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
            where: { id: idByProgram.get(programId)! },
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

test("Google OAuth user persists passwordless in PostgreSQL and supports SavedRoute", async () => {
  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const googleEmail = `google-test-${uniqueSuffix}@example.com`;
  const googleId = `google-sub-${uniqueSuffix}`;

  const created = await resolveGoogleUser(prisma.user, {
    googleId,
    email: googleEmail,
    emailVerified: true,
    name: "Google Integration User",
    image: "https://example.com/avatar.png",
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  try {
    assert.equal(created.user.passwordHash, null);
    assert.equal(created.user.googleId, googleId);
    assert.ok(created.user.emailVerified instanceof Date);

    const program = await prisma.program.findFirst({ select: { id: true } });
    assert.ok(program, "Expected at least one seeded programme in PostgreSQL");

    await prisma.savedRoute.create({
      data: {
        userId: created.user.id,
        programId: program.id,
        orderIndex: 0,
      },
    });

    const saved = await findUserSavedRoutes(prisma, created.user.id);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].programId, program.id);

    const repeat = await resolveGoogleUser(prisma.user, {
      googleId,
      email: googleEmail,
      emailVerified: true,
    });
    assert.equal(repeat.ok, true);
    if (repeat.ok) {
      assert.equal(repeat.user.id, created.user.id);
    }
  } finally {
    await prisma.savedRoute.deleteMany({ where: { userId: created.user.id } });
    await prisma.user.delete({ where: { id: created.user.id } });
  }
});
