# ChoicePilot — The Decision Atlas

> Deterministic engineering counselling & preference-list planner for Madhya Pradesh students — engineered with provenance-tracked cutoff pipelines, pool-isolated PostgreSQL modelling, true-100 multi-year scoring, and full-stack CI verification.

**Live Preview:** https://choice-pilot.vercel.app/

![Landing Hero](docs/media/landing-hero.png)

---

## Why ChoicePilot Exists

State engineering counselling (such as DTE MP B.Tech admissions) requires balancing JEE Main rank eligibility, branch priorities, four-year tuition budget, domicile quotas, seat pools (`OPEN`, `FEMALE`, `TFW`), and multi-round volatility. Most student portals either show static tables or opaque AI "percentages" with fabricated promises.

**ChoicePilot rejects opaque predictions.** Every recommendation exposes its exact component math on a strict 100-point scale, isolates domicile/seat-pool queries so restricted cutoffs never bleed into open recommendations, and carries source verification metadata rather than conflating data provenance with college merit.

---

## Key Capabilities & Visual Tour

### 1. Deterministic True-100 Predictor & Provenance Badges
Students enter rank, counselling category, ordered branch preferences (1–3), optional budget/city constraints, domicile quota, seat pool, and priority mode (`BALANCED`, `PLACEMENTS`, `LOW_FEES`, `BRANCH_FIRST`).

![Predictor Results Breakdown](docs/media/predictor-results.png)

- **Priority-Reweighted 100-Point Scale:** Component weight profiles sum strictly to `100` (`40/25/15/10/10` balanced, `35/20/15/10/20` placement-led, `35/20/25/10/10` fee-led, `35/35/12/8/10` branch-first) with zero raw-sum clamping distortion.
- **Provenance Separation:** Source confidence (`VERIFIED`, `PARTIALLY_VERIFIED`, `DEMO`), cycle tag (`2025 R1 · CRL`), and official source links render cleanly as badges—never inflating merit scores.
- **Multi-Year & Intra-Year Volatility Warnings:** Automatically selects the latest counselling cycle's primary anchor and flags year-over-year tightening (`>= 15%`) or Round 1 vs. Round 2 swings (`>= 20%`).

### 2. Scored & Shortlist Route Comparison
Students compare 2–3 programmes side by side—either scored directly from Predictor inputs or directly from saved Dashboard routes without re-entering predictor filters.

![Side-by-Side Route Comparison](docs/media/compare-routes.png)

### 3. Ordered Counselling Choice List (`/dashboard`)
Authenticated students maintain a persistent priority-ordered preference list (`SavedRoute.orderIndex` indexed in PostgreSQL) with:
- Drag-and-drop plus accessible keyboard Move Up / Move Down reordering backed by atomic `PATCH /api/saved-routes/reorder` transactions.
- Inline per-programme counselling notes (`max 500 chars`).
- Formula-injection-safe CSV export (`=`, `+`, `-`, `@`, tab/CR escaped) and `@media print` sheet formatting.

### 4. URL-Synced Explorer & Audited Admin Console
- `/colleges`: Filterable by search, city, college type, branch, and annual fee with URL query synchronization so Browser Back from `/colleges/[slug]` restores exact filters and page state.
- `/admin`: Role-gated (`ADMIN` verified in Auth.js JWT callback against live PostgreSQL user roles) with transactional CRUD, `openingRank <= closingRank` invariants, shared `DataSource` clone-on-edit isolation, and immediate catalog cache invalidation.

---

## System Architecture

```mermaid
flowchart LR
    UI["Next.js App Router UI\n(Explorer · Predictor · Compare · Dashboard · Admin)"]
    Auth["Auth.js v5\nCredentials + JWT DB Role Sync"]
    API["Route Handlers\nZod Validation + RBAC"]
    RL["Distributed Rate Limiter\nUpstash REST / PostgreSQL RateLimitBucket"]
    Cache["Tag Cache + Invalidation\nunstable_cache + revalidateTag('catalog')"]
    Engine["Deterministic Scoring + Backtester\ncalculate-match.ts & backtest.ts"]
    Pipeline["PDF / CSV Provenance Importer\nSHA-256 + Transactional Replace"]
    DB[("PostgreSQL 16 / Neon\nPooled Runtime + Direct CLI")]

    UI --> API
    UI --> Auth
    API --> Auth
    API --> RL
    API --> Cache
    API --> Engine
    Pipeline --> DB
    Engine --> API
    Cache --> DB
    Auth --> DB
    API --> DB
```

---

## Engineering Decisions & Trade-Offs

| Decision | Trade-Off & Rationale |
| :--- | :--- |
| **Deterministic Scoring vs. LLM Recommendations** | High-stakes admissions planning cannot tolerate hallucinations or stochastic rank flips. Deterministic rules give auditable point breakdowns, sub-millisecond evaluation, and property-testable invariants (`sum(scoreBreakdown) === finalScore <= 100`). |
| **Composite Uniqueness on `(programId, year, round, category, quota, seatPool)`** | Earlier 4-field uniqueness (`programId, year, round, category`) collides when DTE MP publishes `OPEN`, `FEMALE`, `TFW`, and `ALL_INDIA` cutoffs for the same branch and category. Separating `DomicileQuota`, `SeatPool`, and `RankType` prevents cross-pool leakage and preserves multi-pool fidelity. |
| **Shared `DataSource` Clone-on-Edit** | Bulk imports link many `Cutoff` rows to one `DataSource` document hash. When an Admin edits source metadata on a single cutoff (`PATCH /api/admin/cutoffs/[id]`), the transaction checks reference count and clones a new `DataSource` instead of silently mutating sibling rows. |
| **Tag Caching with `{ expire: 0 }` vs. Global `force-dynamic`** | `unstable_cache` with `"catalog"` cache tag avoids repeated read queries across catalog pages while calling `revalidateTag("catalog", { expire: 0 })` across all Admin mutations so changes reflect immediately on the next request. |
| **Multi-Backend Rate Limiting (Upstash REST → PostgreSQL → Memory)** | A module-local `Map()` resets across serverless cold starts and fails across horizontal instances. ChoicePilot checks Upstash Redis REST when configured, falls back to an atomic single-query PostgreSQL `RateLimitBucket` upsert (`INSERT ... ON CONFLICT DO UPDATE`), and degrades gracefully to memory on DB outage. Login keys pair `${clientIp}:${email}` so an attacker cannot lock out another user's email globally. |
| **Dual Connection Strings (`DATABASE_URL` & `DIRECT_URL`)** | `@prisma/adapter-pg` uses pooled connections at runtime (`DATABASE_URL`) for low serverless latency, while `prisma.config.ts` prefers `DIRECT_URL` so schema migrations bypass PgBouncer transaction-pooling limitations. |

---

## Dataset Provenance & Empirical Backtest Results

- **Verified Dataset (`data/verified-cutoffs.csv`):** **15 Madhya Pradesh B.Tech colleges** across **77 canonical programmes** and **1,835 aggregated `VERIFIED` cutoff rows** parsed from official **DTE MP 2024 & 2025 Round 1 and Round 2** JEE Main Common Merit Rank (`CRL`) PDFs in `data/raw/manifest.json` (`0` malformed rows across `7,980` scanned table rows; `204/204` (`11.1%`) spot-check audit match).
- **Verified Fee & Placement Coverage ([`data/verified-college-metadata.json`](data/verified-college-metadata.json)):** **73/77 programmes** (14/15 colleges) carry verified official `2024–27` tuition/academic fees from institutional fee notices and MP Admission & Fee Regulatory Committee (`AFRC`) orders, and **52/77 programmes** carry verified `T&P` average/highest or `NIRF'2026` 4-yr UG median salary disclosures (`REWA`/`REC` omitted metrics remain strictly `null`).
- **Multi-Category & Pool Coverage:** Covers `GENERAL (854)`, `OBC (275)`, `EWS (266)`, `SC (254)`, `ST (186)`, `MP_DOMICILE (1,672)`, `ALL_INDIA (163)`, and `OPEN (1,190) / FEMALE (413) / TFW (232)` seat pools. Predictor, Compare, and Saved Routes strictly isolate `MP_DOMICILE · OPEN` cutoffs.
- **Empirical `2024 → 2025` Backtest Calibration (`npm run backtest -- --sweep`):** Across **515 cross-year pairs (`4,635` deterministic probe queries, `+11.13%` mean YoY rank relaxation)**, tightening `DEFAULT_BAND_THRESHOLDS.safeFactor` from **`0.85 → 0.80`** (retaining `1.25x` Dream ceiling):
  - **`SAFE` Hit Rate:** **`98.4%`** overall (`98.0% → 98.4%`), reducing `SAFE` false optimism by **`20%` (`2.0% → 1.6%`)**, and cutting Round-2 volatility false optimism by **`3.7 pp` (`83.0% → 86.7%` hit rate across 313 R2 pairs)**.
  - **`TARGET` / `DREAM` Hit Rates:** **`87.9%`** Target (`+1.6 pp`), **`38.1%`** Dream (strictly monotonic `98.4% > 87.9% > 38.1%` across all categories; every category `>= 96.0%` `SAFE`).
  - Full methodology, cohort sweeps, and parser provenance live in [`docs/BACKTEST_REPORT.md`](docs/BACKTEST_REPORT.md).

---

## Test Pyramid & CI Pipeline

Every push and pull request to `main` triggers [`.github/workflows/ci.yml`](.github/workflows/ci.yml) against an ephemeral `postgres:16-alpine` service container:

- **Unit & Mocked API Suite (`npm test` via Vitest):** 10 test files / 48 tests covering DTE MP coordinate PDF parsing & R2 gender aggregation, fee/placement metadata merging, true-100 scoring weights, multi-year volatility warnings, pool/quota isolation, formula-safe CSV export, CSV importer validation rules, backtest metric math, rate limiting, and Route Handler RBAC/ownership isolation (`/api/auth/signup`, `/api/predictor`, `/api/saved-routes`, `/api/saved-routes/reorder`, `/api/admin/**`).
- **Real PostgreSQL Integration Suite (`npm run test:db`):** Verifies atomic `RateLimitBucket` window enforcement/reset and `SavedRoute` append/note/reorder/delete-compaction transactions against live PostgreSQL.
- **Playwright End-to-End Suite (`npm run test:e2e`):** Automates `/` → `/colleges` URL filter + Browser Back restoration → `/predictor` → `/compare` → `/signup` → `/login` → `/dashboard` priority reorder + note persistence across reload + shortlist comparison.
- **Static & Build Gates:** `npm run lint` (ESLint) · `npx tsc --noEmit` (TypeScript strict) · `npm run build` (Next.js 16 Turbopack production build).

---

## Local Setup

### Option A — Quick Start with Docker Compose (Recommended)

1. Start PostgreSQL 16 + Redis 7:
   ```bash
   docker compose up -d postgres redis
   ```
2. Copy environment variables from `.env.docker.example` (or `.env.example`):
   ```bash
   cp .env.docker.example .env
   ```
   Required variables:
   - `DATABASE_URL` — Pooled PostgreSQL runtime URL (`lib/prisma.ts`)
   - `DIRECT_URL` — Direct PostgreSQL connection for Prisma CLI migrations (`prisma.config.ts`)
   - `AUTH_SECRET` — NextAuth v5 signing secret
   - Optional: `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN` (when omitted, rate limiting uses PostgreSQL `RateLimitBucket`)
3. Install, migrate, seed, load verified DTE MP cutoffs, and launch:
   ```bash
   npm install
   npx prisma migrate deploy
   npx prisma db seed
   npm run import:cutoffs -- --file data/verified-cutoffs.csv --replace-demo
   npm run dev
   ```

### Option B — Full Verification & Data Pipeline Commands

```bash
# Unit + API RBAC tests (no database required)
npm test

# Real PostgreSQL integration tests (requires DATABASE_URL)
npm run test:db

# Typecheck, ESLint, and production build
npx tsc --noEmit
npm run lint
npm run build

# End-to-end Playwright smoke suite (requires production build + DATABASE_URL)
npm run test:e2e

# Parse official PDFs, validate CSV import & run 2024->2025 empirical backtest
npm run parse:cutoffs -- --out data/verified-cutoffs.csv
npm run import:cutoffs -- --file data/verified-cutoffs.csv --dry-run
npm run backtest -- --base-year 2024 --target-year 2025 --sweep
```

### Production Container Build

```bash
docker build -t choicepilot:local .
docker run --rm -p 3000:3000 --env-file .env choicepilot:local
```

---

## Author

**Shaurya Agrawal**
