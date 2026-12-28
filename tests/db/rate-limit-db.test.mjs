import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { checkRateLimit } from "../../lib/rate-limit.ts";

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

test("PostgreSQL RateLimitBucket enforces quota across instances and resets after window expiry", async () => {
  const key = `test-pg-rl:${Date.now()}:${Math.random().toString(36).slice(2)}`;
  const t0 = 1_800_000_000_000;

  try {
    const first = await checkRateLimit(key, 2, 60_000, { db: prisma, now: t0 });
    assert.equal(first.allowed, true);
    assert.equal(first.backend, "postgres");

    const second = await checkRateLimit(key, 2, 60_000, {
      db: prisma,
      now: t0 + 5_000,
    });
    assert.equal(second.allowed, true);
    assert.equal(second.backend, "postgres");

    const blocked = await checkRateLimit(key, 2, 60_000, {
      db: prisma,
      now: t0 + 10_000,
    });
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.backend, "postgres");
    assert.equal(blocked.retryAfterSeconds, 50);

    // Once the window expires, the counter resets cleanly
    const reset = await checkRateLimit(key, 2, 60_000, {
      db: prisma,
      now: t0 + 60_001,
    });
    assert.equal(reset.allowed, true);
    assert.equal(reset.backend, "postgres");
  } finally {
    await prisma.rateLimitBucket.deleteMany({ where: { key } });
  }
});
