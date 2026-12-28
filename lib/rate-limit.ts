export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  backend: "upstash" | "postgres" | "memory";
}

export interface PostgresRateLimitDb {
  $queryRaw: <T = unknown>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ) => Promise<T>;
  $executeRaw?: (
    strings: TemplateStringsArray,
    ...values: unknown[]
  ) => Promise<unknown>;
}

export interface CheckRateLimitOptions {
  db?: PostgresRateLimitDb;
  upstashUrl?: string;
  upstashToken?: string;
  fetchImpl?: typeof fetch;
  now?: number;
}

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();
const MAX_MEMORY_BUCKETS = 5000;

function pruneMemoryBuckets(now: number) {
  if (memoryBuckets.size < MAX_MEMORY_BUCKETS) return;
  for (const [key, bucket] of memoryBuckets) {
    if (bucket.resetAt <= now) {
      memoryBuckets.delete(key);
    }
  }
}

/**
 * Extract the best-effort client IP from request headers behind proxies/CDNs.
 */
export function extractClientIp(
  headers?: { get(name: string): string | null } | null
): string {
  const forwarded = headers?.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = headers?.get("x-real-ip")?.trim();
  return forwarded || realIp || "unknown";
}

/**
 * Pure in-memory fixed-window limiter used as a fallback and in unit tests.
 */
export function checkMemoryRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now()
): RateLimitResult {
  pruneMemoryBuckets(now);

  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0, backend: "memory" };
  }

  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      backend: "memory",
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0, backend: "memory" };
}

/**
 * Multi-instance Upstash Redis REST fixed-window counter.
 */
export async function checkUpstashRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  url: string,
  token: string,
  fetchImpl: typeof fetch = fetch
): Promise<RateLimitResult> {
  const baseUrl = url.replace(/\/+$/, "");
  const redisKey = `rl:${key}`;

  const response = await fetchImpl(`${baseUrl}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCR", redisKey],
      ["PEXPIRE", redisKey, windowMs, "NX"],
      ["PTTL", redisKey],
    ]),
    signal: AbortSignal.timeout(1500),
  });

  if (!response.ok) {
    throw new Error(`Upstash REST rate-limit failed with HTTP ${response.status}`);
  }

  const results = (await response.json()) as Array<{
    result?: number;
    error?: string;
  }>;

  const count = Number(results?.[0]?.result ?? 0);
  const ttlMs = Number(results?.[2]?.result ?? -1);

  if (ttlMs === -1) {
    // Recover from a split failure where INCR ran without expiry
    void fetchImpl(`${baseUrl}/pexpire/${encodeURIComponent(redisKey)}/${windowMs}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(1000),
    }).catch(() => undefined);
  }

  const retryAfterSeconds =
    ttlMs > 0
      ? Math.max(1, Math.ceil(ttlMs / 1000))
      : Math.max(1, Math.ceil(windowMs / 1000));

  return {
    allowed: count <= limit,
    retryAfterSeconds: count <= limit ? 0 : retryAfterSeconds,
    backend: "upstash",
  };
}

/**
 * Multi-instance atomic PostgreSQL fixed-window counter backed by RateLimitBucket.
 */
export async function checkPostgresRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  db: PostgresRateLimitDb,
  now = Date.now()
): Promise<RateLimitResult> {
  const nowDate = new Date(now);
  const nextReset = new Date(now + windowMs);

  const rows = await db.$queryRaw<
    Array<{ count: number | bigint; resetAt: Date | string }>
  >`
    INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
    VALUES (${key}, 1, ${nextReset})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE
        WHEN "RateLimitBucket"."resetAt" <= ${nowDate} THEN 1
        WHEN "RateLimitBucket"."count" <= ${limit} THEN "RateLimitBucket"."count" + 1
        ELSE "RateLimitBucket"."count"
      END,
      "resetAt" = CASE
        WHEN "RateLimitBucket"."resetAt" <= ${nowDate} THEN ${nextReset}
        ELSE "RateLimitBucket"."resetAt"
      END
    RETURNING "count", "resetAt"
  `;

  if (db.$executeRaw && Math.random() < 0.01) {
    void db
      .$executeRaw`DELETE FROM "RateLimitBucket" WHERE "resetAt" <= ${nowDate}`
      .catch(() => undefined);
  }

  const row = rows[0];
  if (!row) {
    throw new Error("RateLimitBucket upsert returned no rows");
  }

  const count = Number(row.count);
  const resetAtMs =
    row.resetAt instanceof Date
      ? row.resetAt.getTime()
      : new Date(row.resetAt).getTime();

  const allowed = count <= limit;
  const retryAfterSeconds = allowed
    ? 0
    : Math.max(1, Math.ceil((resetAtMs - now) / 1000));

  return {
    allowed,
    retryAfterSeconds,
    backend: "postgres",
  };
}

/**
 * Distributed fixed-window rate limiter:
 * 1. Upstash Redis REST when configured
 * 2. Shared PostgreSQL RateLimitBucket table when a Prisma DB handle is supplied
 * 3. Per-process memory bucket fallback for unit tests and outage tolerance
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  options: CheckRateLimitOptions = {}
): Promise<RateLimitResult> {
  const upstashUrl = options.upstashUrl ?? process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = options.upstashToken ?? process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      return await checkUpstashRateLimit(
        key,
        limit,
        windowMs,
        upstashUrl,
        upstashToken,
        options.fetchImpl
      );
    } catch (error) {
      console.warn("Upstash rate limit error, falling back:", error);
    }
  }

  if (options.db) {
    try {
      return await checkPostgresRateLimit(
        key,
        limit,
        windowMs,
        options.db,
        options.now
      );
    } catch (error) {
      console.warn("Postgres rate limit error, falling back to memory:", error);
    }
  }

  return checkMemoryRateLimit(key, limit, windowMs, options.now);
}
