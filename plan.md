# ChoicePilot — Placement & Product-Ready Master Plan (`plan.md`)

> **Goal:** Upgrade ChoicePilot from a polished 6-college demo MVP into a verified, empirically backtested, production-hardened engineering product that holds up under strict recruiter screening and Senior/Staff SWE technical interviews.
> **Baseline Audited:** `2026-12-28` (HEAD commit `03026a0` on `main`, plus uncommitted local fixes/tests/schema migration).

---

## Executive Readiness Snapshot (Current vs. Target Bar)

| Dimension | Current State | Target Product & Interview Bar |
| :--- | :--- | :--- |
| **Git & Live Sync** | 38 modified + 10+ untracked items locally; `main` & Vercel still on old MVP (`03026a0`) | Clean commit history on `main`, DB migrations deployed, live Vercel deployment synced |
| **Dataset & Provenance** | 6 demo colleges, 15 `2025/R1/GENERAL` rows (`data/raw/manifest.json` has `0` PDFs) | 10–15 real MP colleges across **2024 + 2025**, multi-round, all 5 categories + seat pools, SHA-256 provenance |
| **Recommendation Engine** | Hardcoded `2025 / R1`; raw score sums to `105` and clamps to `100`; `sourceTrust` in merit score | Multi-year & multi-round trend scoring, true `100`-point scale, `sourceTrust` as UI badge only, `RankType` handled |
| **Empirical Validation** | Unvalidated `0.85x / 1.00x / 1.25x` thresholds; zero backtesting | Automated **2024 → 2025 backtest** measuring Safe/Target/Dream hit-rates & documented calibration |
| **Core User Workflow** | Save/remove cards only (`SavedRoute.note` unused, no priority ordering) | Full DTE MP **Ordered Choice List** (`orderIndex`, drag-and-drop/keyboard reorder, notes, printable/CSV export) |
| **Production Resilience** | In-memory `Map()` rate limiter; `force-dynamic` everywhere; no `error.tsx`/`loading.tsx`/`/api/health` | Serverless-safe rate limiting (Redis/DB), tag-based caching (`revalidateTag`), route error/loading boundaries, URL filter sync |
| **Container & Local Repro** | Local DB depends on Neon cloud reachability (`P1001` failures); no `Dockerfile` or Compose | `docker-compose.yml` (Postgres 16 + Redis 7) for zero-cloud dev/tests + verified multi-stage `standalone` `Dockerfile` |
| **Testing & CI/CD** | 15 pure unit/mock tests; no `.github/workflows`, no API/auth integration tests, no E2E | GitHub Actions CI + unit + real-Postgres API/auth RBAC tests + Playwright E2E smoke test |
| **Recruiter Packaging** | Text-only `README.md` with no screenshots, architecture diagram, or metrics | Case-study `README.md` with screenshots/GIF, Mermaid diagram, backtest metrics, and trade-offs |

---

## Execution Order Summary

```text
Module 0 (DB & Git Sync)
   └──► Module 1 (Real PDF -> CSV -> DB Pipeline)
           └──► Module 2 (Multi-Year Engine & True-100 Score)
                   └──► Module 3 (2024->2025 Empirical Backtest)
                           └──► Module 4 (Ordered Choice List + Explorer URL Sync)
                                   └──► Module 5 (Caching, Serverless Rate Limit, Boundaries)
                                           └──► Module 6 (API/E2E Tests & GitHub Actions CI)
                                                   └──► Module 7 (Case-Study README, Live QA & Interview Prep)
```

---

## Module 0: Workspace, Database Sync & Baseline Cleanliness
**Priority:** Blocker | **Why it matters:** Recruiters judge what is actually committed on GitHub `main` and running on the live Vercel link—uncommitted local work doesn't count.

### Tasks
- [x] **Add Docker local reproducibility (`docker-compose.yml` & `.env.docker.example`)**
  - Provision local `postgres:16-alpine` and `redis:7-alpine` services with healthchecks so migrations, imports, and integration tests run locally without Neon dependency.
- [x] **Verify Neon connection strings in `.env`**
  - Set `DATABASE_URL` to the **pooled** Neon string (used by `lib/prisma.ts`).
  - Set `DIRECT_URL` to the **non-pooler** Neon string (used by `prisma.config.ts` for CLI/migrations).
- [x] **Apply pending schema migration & verify DB state**
  - Applied all 6 Prisma migrations (`20261130155400_add_cutoff_pool_quota_provenance`, `20261228152000_add_saved_route_order_index`, `20261228160000_add_rate_limit_bucket`) and `prisma db seed` against both local Docker Postgres (`localhost:5432`) and the active `.env` Neon database (`Database schema is up to date!`).
- [x] **Commit existing local improvements cleanly**
  - Grouped local bug fixes/security, pool/quota schema + importer, Docker/health scaffolding, and docs into clean commits on `main`.

### Verification
- `npx prisma migrate status` reports database is up to date (exit `0`).
- `npm test; npm run lint; npx tsc --noEmit; npm run build` all pass cleanly.

---

## Module 1: Real DTE MP Data Ingestion Pipeline (PDF → CSV → DB)
**Priority:** Tier 1 (Dealbreaker) | **Why it matters:** Turning messy official PDFs into validated, provenance-tracked relational rows separates real engineering from CRUD tutorials.

### Target Scope
- **10–15 MP Engineering Colleges** (mix of Government, Autonomous, Private): e.g., SGSITS Indore, IET DAVV Indore, MITS Gwalior, UIT RGPV Bhopal, JEC Jabalpur, SATI Vidisha, LNCT Bhopal, LNCT&S Bhopal, TIT Bhopal, OIST Bhopal, Acropolis Indore, IPS Academy Indore, Medicaps/UIT Shivpuri/Rewa (based on official DTE PDF availability).
- **Coverage:** **2024 and 2025** counselling cycles, **Round 1 & Round 2** (plus Upgrade if published), **all 5 categories** (`GENERAL`, `OBC`, `SC`, `ST`, `EWS`), and **seat pools/quotas** (`MP_DOMICILE`, `ALL_INDIA`, `OPEN`, `FEMALE`, `TFW`).

### Tasks
- [x] **Download & fingerprint official DTE MP PDFs**
  - Downloaded 2024 and 2025 Round 1, Round 1 Upgrade, and Round 2 B.Tech cutoff PDFs from `https://dte.mponline.gov.in` into `data/raw/` (ignored by `.gitignore`).
  - Recorded SHA-256 checksums, byte sizes, `sourceUrl`, `year`, `round`, and notes inside `data/raw/manifest.json` (tracked in git).
- [x] **Inspect PDF encoding & rank convention**
  - Confirmed all 6 PDFs contain selectable digital text (not scans) and state `BASED ON JEE COMMON MERIT RANK` / `BASED ON JEE MAIN COMMON MERIT RANK` (`RankType = CRL` across all categories).
- [x] **Build reproducible PDF → CSV parser (`lib/import/dte-mp-parser.ts` & `scripts/parse-dte-pdf.mjs`)**
  - Extracted coordinate-anchored tables via `pdfjs-dist` for 15 target MP colleges (`SGSITS`, `IET DAVV`, `MITS`, `JEC`, `UIT RGPV`, `SATI`, `UEC Ujjain`, `IGEC Sagar`, `REC Rewa`, `LNCT`, `LNCT&S`, `OIST`, `TIT`, `Acropolis`, `IPS Academy`).
  - Mapped canonical DTE branches, categories (`GENERAL`, `OBC`, `SC`, `ST`, `EWS`), quotas (`MP_DOMICILE`, `ALL_INDIA`), pools (`OPEN`, `FEMALE`, `TFW`), R2 `ELIGIBLE CATEGORY` sub-row bounds (`min opening`, `max closing`), `rank_type = CRL`, SHA-256 provenance, and `confidence = "VERIFIED"`.
- [x] **Pilot, validate, import & audit**
  - Piloted `sgsits-indore`, dry-run validated all 1,835 rows, imported via `--replace-demo` onto both local Docker PostgreSQL and `.env` Neon DB (`15 colleges · 77 programmes · 1,835 verified cutoffs`), spot-checked `204/1,835 (11.1%)` rows directly against PDF coordinates (`0` mismatches), and added unit tests in `tests/unit/parser.test.ts`.

### Verification
- `npm run import:cutoffs -- --file data/verified-cutoffs.csv --dry-run` passes with `0` Zod or duplicate errors.
- Database contains `VERIFIED` cutoffs across 2024 & 2025, multiple rounds, and all 5 categories.

---

## Module 2: Multi-Year, Multi-Round & True-100 Scoring Engine
**Priority:** Tier 1 (Dealbreaker) | **Why it matters:** Interviewers will inspect `calculate-match.ts` line-by-line; clamping `105` to `100`, ignoring `2024`/Round 2, and inflating rank fit with `sourceTrust` are immediate red flags.

### Tasks
- [x] **Refactor score math to a true 100-point scale (`lib/recommendation-engine/calculate-match.ts`)**
  - Removed `sourceTrust` from numeric match scores (exposed `sourceConfidence`, `sourceTitle`, and safe `sourceUrl` strictly as UI badges).
  - Defined `PRIORITY_WEIGHTS` whose component maximums always sum strictly to **100** (`BALANCED: 40/25/15/10/10`, `PLACEMENTS: 35/20/15/10/20`, `LOW_FEES: 35/20/25/10/10`, `BRANCH_FIRST: 35/35/12/8/10`) without silent clamping.
- [x] **Upgrade data query & scoring to multi-year + multi-round (`lib/queries/`)**
  - Replaced hardcoded `V1_YEAR = 2025, V1_ROUND = 1` in `lib/queries/v1-cutoffs.ts` with `buildCutoffWhere(category, quota, seatPool)` ordered `[{ year: "desc" }, { round: "asc" }]` and added `selectEffectiveCutoffSnapshot` in `calculate-match.ts`.
  - Surfaces YoY tightening (`>= 15%`) and intra-year round volatility (`>= 20%`) warnings in `Recommendation.warnings`.
- [x] **Support `RankType` & seat-pool clarity in Predictor + Compare**
  - Updated `app/api/predictor/route.ts`, `app/predictor/page.tsx`, `components/predictor/PredictorClient.tsx`, and `app/compare/page.tsx` with `quota` (`MP_DOMICILE`, `ALL_INDIA`) and `seatPool` (`OPEN`, `FEMALE`, `TFW`) selectors, RankType helper guidance (`CRL` vs `Category Rank`), and strict cross-pool isolation tests.
- [x] **Keep landing preview synchronized**
  - Updated `components/landing/RecommendationPreviewSection.tsx` and `components/landing/DecisionAtlasVisual.tsx` so the example LNCT Bhopal CSE breakdown displays the synced true-100 score (`89 / 100`) and provenance badge without `Source Trust` points.

### Verification
- Updated `tests/unit/core.test.ts` and `tests/unit/pool-isolation.test.ts` asserting `sum(scoreBreakdown) === finalScore <= 100`, multi-year trend warnings, and strict pool isolation.

---

## Module 3: Empirical Backtesting & Threshold Calibration
**Priority:** Tier 1 (Biggest Interview Differentiator) | **Why it matters:** Proving your algorithm against real held-out data converts "I picked 85% and 125%" into *"I tested 2024 cutoffs against 2025 outcomes and calibrated the thresholds."*

### Tasks
- [x] **Build reproducible backtest engine & CLI script (`lib/recommendation-engine/backtest.ts` & `scripts/backtest.mjs`)**
  - Aligns matching `(programId, category, quota, seatPool, rankType)` tuples across `baseYear` and `targetYear` (from DB or `--file <csv>`) and evaluates `calculateMatch` classifications (`SAFE`, `TARGET`, `DREAM`) against held-out `targetClosingRank` eligibility (`npm run backtest`).
- [x] **Measure & tune band thresholds**
  - Executed `npm run backtest -- --sweep` across 515 cross-year pairs (`2024 → 2025`, 4,635 probes): tightened `DEFAULT_BAND_THRESHOLDS.safeFactor` from `0.85 → 0.80` (`SAFE` hit rate `98.4%`, false optimism `1.6%`, `TARGET 87.9%`, `DREAM 38.1%`, Round-2 `SAFE` improved `83.0% → 86.7%`).
- [x] **Publish methodology & results**
  - Documented Before vs. After metrics, cohort sweeps, and dataset provenance in `docs/BACKTEST_REPORT.md` and `README.md`.

### Verification
- `npm run backtest` executes deterministically against DB (or exported verified CSV) and prints clean precision/coverage metrics per band.

---

## Module 4: Complete Counselling Workflow — Ordered Choice List & Explorer UX
**Priority:** Tier 2 (Product Completeness) | **Why it matters:** Makes ChoicePilot feel like an end-to-end tool a real MP student would actually use during DTE counselling.

### Tasks
- [x] **Database migration for priority ordering (`prisma/schema.prisma`)**
  - Add `orderIndex Int @default(0)` (and index `[userId, orderIndex]`) to `SavedRoute`. Note: `SavedRoute.note` already exists in schema (`line 154`) and should now be exposed in UI/API.
  - Generate and deploy Prisma migration cleanly.
- [x] **Ordered choice-list API (`app/api/saved-routes/route.ts` & `app/api/saved-routes/reorder/route.ts`)**
  - Update `GET /api/saved-routes` to order by `[{ orderIndex: "asc" }, { createdAt: "asc" }]` and `POST` to append at `max(orderIndex) + 1`.
  - Add `PATCH /api/saved-routes` to update `note` (Zod-validated max length, scoped to `userId`).
  - Add `PATCH /api/saved-routes/reorder` accepting ordered `programIds[]`, verifying ownership, and updating `orderIndex` atomically inside `prisma.$transaction`.
- [x] **Dashboard Choice-List Planner UI (`app/dashboard/page.tsx` & `components/dashboard/ChoiceListClient.tsx`)**
  - Render numbered preference slots (`#1`, `#2`, `#3`...) with **drag-and-drop AND accessible Up/Down buttons**.
  - Inline note editor per route (e.g., *"Backup if fees stay under ₹1L"*).
  - Checkbox selection on saved routes to jump directly to `/compare` from `/dashboard`.
  - **Export options:**
    - Clean print view (`window.print()` with `@media print` CSS hiding nav/buttons).
    - Client-side **CSV export** of the student's ordered preference sheet (Priority #, College, City, Branch, Annual Fee, Closing Rank, Notes).
- [x] **Sync Explorer filters with URL search params (`components/colleges/CollegeExplorerClient.tsx` & `app/colleges/page.tsx`)**
  - Read initial filters/page from URL (`?search=...&city=...&type=...&branch=...&maxFee=...&page=...`) and update URL via `router.replace(..., { scroll: false })` on Apply/Clear/Page change so navigating to `/colleges/[slug]` and clicking Browser Back preserves filters.

### Verification
- Drag/drop and button reordering persist across full page reloads.
- Clicking into a college from filtered `/colleges` and pressing Back restores the exact filters and page.

---

## Module 5: Production Backend Resilience, Caching & Serverless Hardening
**Priority:** Tier 2 (Senior Engineering Signal) | **Why it matters:** Directly answers system design questions about serverless state, DB latency, caching invalidation, and graceful degradation.

### Tasks
- [x] **Upgrade rate limiting off module-local `Map()` (`lib/rate-limit.ts`)**
  - Support a shared backend (Upstash Redis REST via env vars if configured, or a lightweight PostgreSQL `RateLimitBucket` fallback / sliding window) so rate limiting works across multiple Vercel serverless instances.
  - Key login attempts in `auth.ts` by `${clientIp}:${email}` (or layered IP + IP+email limits) instead of bare `login:${email}` so an attacker cannot lock out a victim's email account.
- [x] **Tag-based catalog caching & invalidation (`lib/colleges.ts`, `app/api/colleges/**`, `app/api/admin/**`)**
  - Cache read-heavy queries (`getAvailableCities`, college catalog lookups, college detail `getCollege(slug)`) using Next.js `unstable_cache` / `use cache` + cache tag `"catalog"`.
  - Call `revalidateTag("catalog", { expire: 0 })` (Next.js 16 2-arg signature) inside Admin `POST`/`PATCH` mutations so edits appear immediately while normal reads avoid hitting PostgreSQL on every request.
- [x] **Production multi-stage `Dockerfile` + `.dockerignore`**
  - Gate `output: "standalone"` cleanly via `NEXT_OUTPUT_STANDALONE=true` in `next.config.ts` (preserving default Vercel deployment behavior) and build a slim non-root multi-stage `node:24-alpine` container verified against Compose Postgres/Redis.
- [x] **Health check endpoint (`app/api/health/route.ts`)**
  - Add `GET /api/health` running `await prisma.$queryRaw\`SELECT 1\`` with strict timeout handling; return `200 { status: "ok", db: "up" }` or `503 { status: "degraded" }` without leaking error internals.
- [x] **App Router error & loading resilience**
  - Add route-level `loading.tsx` skeletons and `error.tsx` recovery UIs (with retry button) for `/colleges`, `/colleges/[slug]`, `/predictor`, `/compare`, `/dashboard`, and `/admin`, plus a branded `app/not-found.tsx`.
- [x] **Database search & query tuning**
  - Benchmarked combined `GET /api/colleges` (`search` + `branch` + `maxFee`) with `EXPLAIN ANALYZE`: `1.707 ms` execution time using `Program_branchCode_idx` bitmap scan; `pg_trgm` GIN index not yet warranted at current catalog scale.

### Verification
- Simulate DB timeout / invalid route -> renders clean `error.tsx` / `not-found.tsx` instead of unhandled crash.
- Admin edit immediately reflects on `/colleges` via cache tag invalidation.

---

## Module 6: Automated Test Pyramid & GitHub Actions CI/CD
**Priority:** Tier 2 (Hiring Bar Proof) | **Why it matters:** Automated tests + green CI badges show engineering discipline before you say a word in an interview.

### Tasks
- [x] **Clean up test runner configuration (`package.json` / Vitest)**
  - Eliminated `MODULE_TYPELESS_PACKAGE_JSON` warnings by migrating unit, API, and PostgreSQL integration suites to Vitest (`vitest.config.mts` and `vitest.db.config.mts`) with native TypeScript and `@/` path alias resolution.
- [x] **Add API Route Handler & Auth RBAC integration tests (`tests/api/*.test.ts`)**
  - Tested `POST /api/auth/signup`: `400` bad input/JSON, `200` valid creation, `409` duplicate email, `429` rate limit with `Retry-After`.
  - Tested `POST /api/predictor`: `400` invalid branches/rank, `200` structured recommendations and true-100 scores.
  - Tested `GET/POST/PATCH/DELETE /api/saved-routes` and `/reorder`: `401` when unauthenticated, ownership isolation (`user A` cannot mutate `user B` rows), and atomic permutation validation.
  - Tested `/api/admin/**`: `401` anonymous, `403` authenticated `STUDENT`, `201`/`200` authenticated `ADMIN`, `openingRank > closingRank` (`400`), shared `DataSource` clone isolation, and catalog cache invalidation.
- [x] **Add Playwright E2E smoke test (`tests/e2e/smoke.spec.ts`)**
  - Automated critical user journey: Landing (`/`) → Explorer (`/colleges`) URL filter & detail + Browser Back → Predictor (`/predictor`) submit → Compare (`/compare`) 2 routes → Signup/Login → Save, reorder, note & persist on Dashboard (`/dashboard`) → Dashboard shortlist compare.
- [x] **Add GitHub Actions CI workflow (`.github/workflows/ci.yml`)**
  - Triggers on `push` and `pull_request` to `main` with an ephemeral `postgres:16-alpine` service container running `prisma generate`, `npm test`, `prisma migrate deploy` + `seed`, `npm run test:db`, `npm run lint`, `npx tsc --noEmit`, `npm run build`, and Playwright `npm run test:e2e`.

### Verification
- Push branch / open PR -> GitHub Actions CI passes 100% green (`test`, `lint`, `tsc`, `build`).

---

## Module 7: Portfolio Polish, Live Deployment & Interview Defense
**Priority:** Tier 3 (Shortlisting Multiplier) | **Why it matters:** Recruiters spend ~20 seconds on `README.md` + live URL. Make those 20 seconds unforgettable.

### Tasks
- [x] **Rewrite `README.md` as an Engineering Case Study**
  - [x] Added **3 desktop screenshots** (`docs/media/landing-hero.png`, `predictor-results.png`, `compare-routes.png`).
  - [x] Added **Mermaid system architecture diagram**, **Engineering Decisions & Trade-offs**, verified test pyramid summary, and Docker/Prisma local setup docs.
  - [x] Populated **Dataset Provenance & Empirical Backtest Metrics** (`15 colleges · 77 programmes · 1,835 VERIFIED cutoffs`, `98.4%` Safe hit rate) in `README.md` and `docs/BACKTEST_REPORT.md`.
- [x] **Full Production Deployment & Live QA**
  - Pushed verified pipeline, pool-isolated scoring, and UI/accessibility fixes cleanly to `main`, synced **production Neon DB** (`15` colleges · `77` programmes · `1,835` verified cutoffs · `73/77` verified official fees · `52/77` verified package/CTC disclosures), and deployed to Vercel (`https://choice-pilot.vercel.app/`).
  - Verified `/api/health` (`200`), Student RBAC (`403` on `/api/admin/colleges`), Desktop (`1440×900`) & Mobile (`375×812`) zero-overflow layouts, and live mobile E2E journey (signup → predictor → save → reorder → reload persistence → print/export) on `https://choice-pilot.vercel.app/`.
  - Live Lighthouse audit (`https://choice-pilot.vercel.app/`): `/` scored **100 Accessibility / 100 Best Practices / 100 SEO / 71 Perf** (`0.9s` LCP, `0` CLS) and `/colleges` scored **93 Perf / 100 Accessibility / 100 Best Practices / 100 SEO** (`0.9s` LCP, `0` CLS).

---

## Interview Defense Checklist (Prepare These 6 Answers Before Any Interview)

Once Modules 0–7 are complete, you will have concrete, code-backed answers to the hardest questions interviewers ask:

1. **"How do you know your predictor isn't just random heuristics?"**
   - Cite your **2024 → 2025 backtest metrics** from `scripts/backtest.mjs` and explain what threshold adjustment you made based on observed rank drift.
2. **"What tricky data bug did you hit with real counselling cutoffs?"**
   - Explain why `(programId, year, round, category)` caused unique-key collisions across `OPEN`, `FEMALE`, `TFW`, and `MP_DOMICILE` vs `ALL_INDIA` pools—and how `DomicileQuota`, `SeatPool`, and `RankType` solved it.
3. **"Why didn't you use an AI/LLM API to recommend colleges?"**
   - Explain zero-hallucination requirements for high-stakes academic decisions, deterministic testability, latency/cost benefits, and explainable numeric breakdowns.
4. **"How do you protect data provenance when an admin edits a record?"**
   - Walk through `PATCH /api/admin/cutoffs/[id]` checking `refCount` inside `prisma.$transaction` and cloning shared `DataSource` rows instead of mutating sibling cutoffs, plus `fileSha256` verification on imported PDFs.
5. **"How do you handle caching and rate limiting in a serverless Next.js deployment?"**
   - Explain `revalidateTag` invalidation on catalog writes vs serverless `Map()` pitfalls and shared rate-limit storage.
6. **"Why have both `DATABASE_URL` and `DIRECT_URL`?"**
   - Explain PgBouncer connection pooling at runtime (`lib/prisma.ts` + `@prisma/adapter-pg`) vs direct connections required for Prisma schema/DDL migrations (`prisma.config.ts`).

---

### Note on Selection Odds
No single project guarantees a 100% offer on its own (DSA, CS fundamentals, and communication still decide half the process)—**but** completing Modules 0 through 7 removes every common resume/project red flag and gives you real data pipelines, empirical backtesting, system-design depth, and CI/testing proof that puts ChoicePilot ahead of the vast majority of undergraduate portfolios.
