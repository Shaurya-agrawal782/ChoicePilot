# ChoicePilot — Complete Project & Feature Reference

> **Product:** ChoicePilot — The Decision Atlas (`choice-pilot` v0.1.0)
> **Domain:** Explainable engineering counselling planner for Madhya Pradesh students (DTE MP / JEE Main)
> **Live Deployment (from README):** `https://choice-pilot-5hyd.vercel.app/`

This document is the complete technical, product, and feature reference for **ChoicePilot**, written to help you understand, maintain, and extend every part of the codebase.

---

## Table of Contents

1. [Product Vision & Policies](#1-product-vision--policies)
2. [Technology Stack & Tooling](#2-technology-stack--tooling)
3. [Project Folder & File Map](#3-project-folder--file-map)
4. [Environment & Local Setup](#4-environment--local-setup)
5. [Database Schema & Seed Data](#5-database-schema--seed-data)
6. [Feature-by-Feature Deep Dive](#6-feature-by-feature-deep-dive)
   - [6.1 Landing Experience (`/`)](#61-landing-experience-)
   - [6.2 College Explorer (`/colleges`)](#62-college-explorer-colleges)
   - [6.3 College Detail Intelligence (`/colleges/[slug]`)](#63-college-detail-intelligence-collegesslug)
   - [6.4 Smart Match Predictor (`/predictor`)](#64-smart-match-predictor-predictor)
   - [6.5 Branch-Level Route Comparison (`/compare`)](#65-branch-level-route-comparison-compare)
   - [6.6 Authentication & Student Dashboard (`/signup`, `/login`, `/dashboard`)](#66-authentication--student-dashboard-signup-login-dashboard)
   - [6.7 Admin Data Console (`/admin`)](#67-admin-data-console-admin)
   - [6.8 Data Methodology (`/about-data`)](#68-data-methodology-about-data)
7. [Recommendation Engine Specification (`calculateMatch`)](#7-recommendation-engine-specification-calculatematch)
8. [API Reference](#8-api-reference)
9. [Security & Validation Architecture](#9-security--validation-architecture)
10. [Design System & Visual Tokens](#10-design-system--visual-tokens)
11. [Testing & Verification](#11-testing--verification)
12. [Developer Extension Guide (How to Add New Features)](#12-developer-extension-guide-how-to-add-new-features)

---

## 1. Product Vision & Policies

ChoicePilot helps engineering applicants in Madhya Pradesh turn rank, branch preference, annual tuition budget, city preference, and decision priority into transparent counselling routes rather than opaque predictions.

Core principles enforced across the app (`docs/DATA_POLICY.md`, `docs/PRODUCT_SPEC.md`):
- **Deterministic Explainability:** Recommendations are computed from explicit numeric weights and rules in `lib/recommendation-engine/calculate-match.ts`, never AI-generated admission promises.
- **No Fake Claims:** Every cutoff record tracks a `DataSource` and `ConfidenceLevel` (`DEMO`, `PARTIALLY_VERIFIED`, `VERIFIED`).
- **Missing Data Honesty:** Unknown fees, packages, opening ranks, or hostel statuses stay `null` and render as unavailable (`—` or omitted) rather than coerced placeholders.
- **Editorial Dark-to-Paper Design:** Dark atmospheric hero (`#070B14`) transitioning via curved SVG edge into a warm-paper analytical workspace (`#F7F4EE`).

---

## 2. Technology Stack & Tooling

| Area | Package / Tool | Version / Configuration |
| :--- | :--- | :--- |
| **Framework** | Next.js (App Router + Turbopack) | `16.2.7` (`next.config.ts`) |
| **UI Library** | React / React DOM | `19.2.4` |
| **Language** | TypeScript (`strict: true`) | `^5` (`tsconfig.json`, `@/*` -> `./*`) |
| **Styling** | Tailwind CSS v4 + `@tailwindcss/postcss` | `^4` (`app/globals.css` `@theme`) |
| **Animation** | `motion` (`motion/react`) | `^12.40.0` |
| **Icons** | `lucide-react` | `^1.17.0` |
| **ORM & DB** | Prisma + PostgreSQL (`@prisma/adapter-pg`, `pg`) | `prisma@^7.8.0`, `pg@^8.21.0` |
| **Authentication** | Auth.js (`next-auth` Credentials + JWT) + `bcryptjs` | `next-auth@^5.0.0-beta.31`, `bcryptjs@^3.0.3` |
| **Validation** | `zod` | `^4.4.3` |
| **Linting** | ESLint v9 + `eslint-config-next` (Core Web Vitals + TypeScript) | `eslint@^9`, `eslint-config-next@16.2.7` |
| **Testing** | Node.js built-in test runner (`node --test`) | Node `v24.16.0` native TS type stripping |

### NPM Scripts (`package.json`)

- `npm run dev` — Start Next.js development server (Turbopack).
- `npm run build` — Create production Next.js build.
- `npm run start` — Serve production build.
- `npm run lint` — Run ESLint across project (ignores `.next/**`, `out/**`, `build/**`, `next-env.d.ts`, `prisma/seed.js`, `scratch/**`).
- `npm test` — Run unit tests (`node --test tests/*.test.mjs`).
- `npm run import:cutoffs -- --file <path> [--dry-run] [--replace-demo]` — Validate and import CSV cutoffs into PostgreSQL (`scripts/import-cutoffs.mjs`).
- `npm run raw:manifest` — Hash `.pdf` files in `data/raw/` into `data/raw/manifest.json` (`scripts/manifest-pdfs.mjs`).
- `npm run postinstall` — Runs `prisma generate` automatically on install (required for Vercel builds).
- `npx prisma db seed` — Run `node prisma/seed.js` (configured in `package.json` and `prisma.config.ts`).

---

## 3. Project Folder & File Map

```text
ChoicePilot/
├── app/
│   ├── layout.tsx                       # Root HTML shell, Google Fonts, Auth SessionProvider
│   ├── globals.css                      # Tailwind v4 import, CSS tokens, .display-heading, .data-label
│   ├── page.tsx                         # Landing page (Hero + Decision Story + Recommendation Preview)
│   ├── about-data/page.tsx              # Data methodology, bands, confidence labels, responsible-use policy
│   ├── colleges/
│   │   ├── page.tsx                     # Dynamic Server Component wrapper passing DB cities to Explorer
│   │   └── [slug]/page.tsx              # SSR College Detail dossier, cutoffs table, Check My Fit, SaveRoute
│   ├── predictor/page.tsx               # Dynamic Server Component reading URL query params & DB cities
│   ├── compare/page.tsx                 # Dynamic SSR comparison of 2–3 selected programmes
│   ├── dashboard/page.tsx               # Authenticated student workspace with Server Action removal/logout
│   ├── admin/page.tsx                   # ADMIN-gated console wrapper
│   ├── login/page.tsx                   # Credentials login client page
│   ├── signup/page.tsx                  # Account registration client page
│   └── api/
│       ├── auth/[...nextauth]/route.ts  # Auth.js GET/POST handlers
│       ├── auth/signup/route.ts         # POST signup with rate limiting & bcrypt hashing
│       ├── colleges/route.ts            # GET paginated/filtered college list
│       ├── colleges/[slug]/route.ts     # GET full single college JSON by slug
│       ├── predictor/route.ts           # POST deterministic scoring endpoint
│       ├── saved-routes/route.ts        # GET/POST/DELETE authenticated student saved routes
│       └── admin/
│           ├── colleges/route.ts        # GET all colleges + POST create college
│           ├── colleges/[id]/route.ts   # PATCH update college
│           ├── programs/route.ts        # POST create programme
│           ├── programs/[id]/route.ts   # PATCH update programme
│           ├── cutoffs/route.ts         # POST create cutoff + DataSource
│           └── cutoffs/[id]/route.ts    # PATCH update cutoff + isolate shared DataSource
├── components/
│   ├── WorkspaceHeader.tsx              # Sticky shared navigation bar across workspace pages
│   ├── SaveRouteButton.tsx              # Client save/unsave toggle with shared fetch cache
│   ├── ui/ScoreBar.tsx                  # Horizontal score breakdown bar
│   ├── landing/
│   │   ├── HeroNavbar.tsx               # Transparent dark landing navbar
│   │   ├── LandingHero.tsx              # Hero layout & staggered Motion entrance
│   │   ├── DecisionAtlasVisual.tsx      # Responsive mobile card + desktop animated SVG route map
│   │   ├── DecisionStorySection.tsx     # Dark-to-paper curved transition + 4-step factor narrative
│   │   └── RecommendationPreviewSection.tsx # Static explainable score dossier preview (86/100)
│   ├── colleges/
│   │   ├── CollegeExplorerClient.tsx    # Client query state, AbortController fetch, pagination/errors
│   │   ├── CollegeFilters.tsx           # Search, city, type, branch, maxFee filter bar
│   │   ├── CollegeCard.tsx              # Summary card for Explorer results
│   │   └── CollegePagination.tsx        # Page navigation controls
│   ├── predictor/
│   │   └── PredictorClient.tsx          # Predictor form, auto-run on /compare return, results & compare tray
│   └── admin/
│       └── AdminConsoleClient.tsx       # 3-pane admin CRUD manager (Colleges -> Programmes -> Cutoffs)
├── lib/
│   ├── prisma.ts                        # Singleton PrismaClient using PrismaPg + pg.Pool
│   ├── admin-auth.ts                    # verifyAdmin() returning 401/403 or { user, status: 200 }
│   ├── admin-api.ts                     # JSON body parser, http(s) URL Zod schema, error responses
│   ├── colleges.ts                      # getAvailableCities() querying distinct cities from DB
│   ├── constants.ts                     # Labels, colors, branch/category/priority/band options
│   ├── formatters.ts                    # formatFee(), formatPackage(), isSafeHttpUrl(), formatZodError()
│   ├── rate-limit.ts                    # In-memory fixed-window rate limiter (checkRateLimit)
│   └── recommendation-engine/
│       └── calculate-match.ts           # Pure deterministic scoring & band classification engine
├── prisma/
│   ├── schema.prisma                    # PostgreSQL schema (6 models, 7 enums)
│   ├── seed.js                          # Idempotent demo seeder (6 MP colleges, 15 programmes, 15 cutoffs)
│   ├── promote-admin.js                 # CLI script to promote a user email to UserRole.ADMIN
│   └── migrations/                      # 3 SQL migrations (init, user/savedRoutes, userRole)
├── tests/
│   └── core.test.mjs                    # Node test suite for calculateMatch, formatters, rate limiter
├── docs/                                # PRODUCT_SPEC.md, DESIGN_SYSTEM.md, ARCHITECTURE.md, DATA_POLICY.md, BUILD_LOG.md
├── auth.ts                              # Auth.js configuration (Credentials provider, JWT sync)
├── next.config.ts                       # Security response headers
├── prisma.config.ts                     # Prisma CLI config pointing to schema, migrations, seed, DATABASE_URL
└── eslint.config.mjs                    # ESLint flat config
```

---

## 4. Environment & Local Setup

### Required Environment Variables (`.env`)

Defined in `.env.example`:

| Variable | Purpose | Example |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL / Neon connection string used by Prisma CLI (`prisma.config.ts`) and runtime (`lib/prisma.ts`) | `postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require` |
| `AUTH_SECRET` | Cryptographic secret used by Auth.js v5 (`auth.ts`) to sign and encrypt JWT session cookies | Random high-entropy 32+ byte string |

### Commands

```bash
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

To grant admin permissions to an existing account:

```bash
node prisma/promote-admin.js user@example.com
```

---

## 5. Database Schema & Seed Data

Configured in `prisma/schema.prisma` with `previewFeatures = ["driverAdapters"]` and `@prisma/adapter-pg`.

### Enums

- `CollegeType`: `GOVERNMENT`, `PRIVATE`, `AUTONOMOUS`
- `ExamType`: `JEE_MAIN`, `MP_DTE`
- `BranchCode`: `CSE`, `AIML`, `IT`, `EC`, `ME`, `CE`
- `Category`: `GENERAL`, `OBC`, `SC`, `ST`, `EWS`
- `SourceType`: `OFFICIAL_COUNSELLING`, `OFFICIAL_COLLEGE`, `REGULATORY`, `RANKING`, `DEMO`
- `ConfidenceLevel`: `VERIFIED`, `PARTIALLY_VERIFIED`, `DEMO`
- `DomicileQuota`: `MP_DOMICILE`, `ALL_INDIA`, `OUTSIDE_MP`, `INSTITUTE_LEVEL`
- `SeatPool`: `OPEN`, `FEMALE`, `TFW`, `PWD`, `DEFENCE`, `FREEDOM_FIGHTER`, `OTHER`
- `RankType`: `CRL`, `CATEGORY`, `MERIT_INDEX`
- `UserRole`: `STUDENT`, `ADMIN`

### Models & Constraints

1. **`College`**
   - Fields: `id` (cuid), `name`, `slug` (unique), `city`, `state` (default `"Madhya Pradesh"`), `type`, `affiliation?`, `approvalStatus?`, `officialWebsite?`, `overview?`, `hostelAvailable?` (`Boolean?`), `createdAt`, `updatedAt`.
   - Indexes: `@@index([city])`, `@@index([type])`.
   - Relation: 1-to-many `Program[]`.

2. **`Program`**
   - Fields: `id` (cuid), `collegeId`, `branchCode`, `branchName`, `degree` (default `"B.Tech"`), `durationYears` (default `4`), `annualFee?` (`Int?`), `examAccepted`, `averagePackage?` (`Float?`, in LPA), `highestPackage?` (`Float?`, in LPA), `placementYear?`, `createdAt`, `updatedAt`.
   - Constraints: `@@unique([collegeId, branchCode, examAccepted])`, cascade delete from `College`.
   - Indexes: `@@index([branchCode])`, `@@index([annualFee])`, `@@index([examAccepted])`.
   - Relations: `Cutoff[]`, `SavedRoute[]`.

3. **`DataSource`**
   - Fields: `id` (cuid), `title`, `url?`, `sourceType`, `academicYear?`, `verifiedAt?`, `downloadedAt?`, `fileSha256?`, `confidence` (default `DEMO`), `notes?`, `createdAt`.
   - Relation: `Cutoff[]` (`onDelete: SetNull` in SQL migration).

4. **`Cutoff`**
   - Fields: `id` (cuid), `programId`, `sourceId?`, `counsellingAuthority` (default `"DTE MP"`), `year`, `round`, `category`, `quota` (`DomicileQuota`, default `MP_DOMICILE`), `seatPool` (`SeatPool`, default `OPEN`), `rankType` (`RankType`, default `CRL`), `openingRank?`, `closingRank`, `createdAt`.
   - Constraints: `@@unique([programId, year, round, category, quota, seatPool])`, cascade delete from `Program`.
   - Indexes: `@@index([closingRank])`, `@@index([category])`, `@@index([year])`, `@@index([quota, seatPool])`.

5. **`User`**
   - Fields: `id` (cuid), `name`, `email` (unique), `passwordHash`, `role` (default `STUDENT`), `createdAt`, `updatedAt`.
   - Relation: `SavedRoute[]`.

6. **`SavedRoute`**
   - Fields: `id` (cuid), `userId`, `programId`, `note?` (currently unused in UI/API; ready for future feature expansion), `createdAt`.
   - Constraints: `@@unique([userId, programId])`, cascade delete from `User` and `Program`.
   - Index: `@@index([userId])`.

### Seeded Demo Dataset (`prisma/seed.js`)

The seeder clears only `DEMO`-confidence sources/cutoffs and the 6 demo slugs (`lnct-bhopal`, `tit-bhopal`, `uit-rgpv-bhopal`, `sgsits-indore`, `mits-gwalior`, `jec-jabalpur`), preserving any non-demo/admin-verified records. All 15 seeded programmes accept `JEE_MAIN`, have `placementYear: "2024"`, and carry one `GENERAL / 2025 / Round 1` cutoff linked to `"Development Demo Dataset"` (`ConfidenceLevel.DEMO`):

| College | Slug | City | Type | Programmes (Fee / Avg Pkg / High Pkg / 2025 R1 Closing Rank) |
| :--- | :--- | :--- | :--- | :--- |
| **LNCT Bhopal** | `lnct-bhopal` | Bhopal | `PRIVATE` | `CSE` (₹1.20L / 5.2L / 19.5L / 45,000), `AIML` (₹1.25L / 4.8L / 15.0L / 55,000) |
| **TIT Bhopal** | `tit-bhopal` | Bhopal | `PRIVATE` | `CSE` (₹90K / 3.8L / 12.0L / 65,000), `IT` (₹85K / 3.5L / 10.0L / 75,000) |
| **UIT RGPV** | `uit-rgpv-bhopal` | Bhopal | `GOVERNMENT` | `CSE` (₹45K / 4.5L / 15.0L / 35,000), `IT` (₹45K / 4.0L / 12.0L / 42,000), `EC` (₹45K / 3.8L / 10.0L / 48,000) |
| **SGSITS Indore** | `sgsits-indore` | Indore | `AUTONOMOUS` | `CSE` (₹95K / 8.5L / 32.0L / 12,000), `IT` (₹95K / 7.5L / 24.0L / 18,000), `EC` (₹95K / 6.5L / 18.0L / 22,000) |
| **MITS Gwalior** | `mits-gwalior` | Gwalior | `AUTONOMOUS` | `CSE` (₹85K / 5.5L / 20.0L / 28,000), `IT` (₹85K / 5.0L / 16.0L / 34,000) |
| **JEC Jabalpur** | `jec-jabalpur` | Jabalpur | `GOVERNMENT` | `CSE` (₹50K / 6.0L / 24.0L / 25,000), `IT` (₹50K / 5.5L / 18.0L / 30,000), `ME` (₹50K / 4.5L / 12.0L / 38,000) |

---

## 6. Feature-by-Feature Deep Dive

### 6.1 Landing Experience (`/`)

- **Files:** `app/page.tsx`, `components/landing/*`
- **Navbar (`HeroNavbar.tsx`):** Brand wordmark + links to `/colleges`, `#how-it-works`, `/about-data`, and CTA `Start My Route` (`/predictor`).
- **Hero (`LandingHero.tsx` & `DecisionAtlasVisual.tsx`):**
  - Staggered Motion entrance respecting `useReducedMotion()` (falls back to minimal opacity fade).
  - Desktop shows an SVG coordinate map (`viewBox="0 0 500 380"`) with progressive `pathLength` line drawing from `YOUR PROFILE` (`48,240`) to `DREAM` (SGSITS Indore CSE), `TARGET` (`LNCT BHOPAL` CSE, `86 / 100`), and `SAFE` (MITS Gwalior IT).
  - Mobile renders a clean stacked card layout without horizontal overflow.
- **Decision Story (`DecisionStorySection.tsx`):**
  - Curved paper-edge SVG bridge from `bg-midnight` to `bg-paper`.
  - Scroll-triggered (`whileInView`, `once: true`) 4-factor cards (`01 Rank`, `02 Branch Priority`, `03 Annual Budget`, `04 Decision Priority`) leading into a `GENERATED ROUTE` outcome card (`3 Dream · 6 Target · 9 Safe`).
- **Explainable Preview (`RecommendationPreviewSection.tsx`):**
  - Static dossier card illustrating the 6 scoring components (`28/35 + 25/25 + 15/15 + 10/10 + 7/10 + 1/5 = 86 / 100`) alongside the 3 product principles (`Cutoff-aware`, `Budget-conscious`, `Source-backed`).

### 6.2 College Explorer (`/colleges`)

- **Files:** `app/colleges/page.tsx`, `components/colleges/*`, `app/api/colleges/route.ts`, `lib/colleges.ts`
- **Dynamic Cities:** `app/colleges/page.tsx` (`force-dynamic`) fetches distinct college cities via `getAvailableCities()` so newly added cities from the Admin Console immediately appear in the dropdown.
- **Filtering & Pagination:**
  - Filters (`CollegeFilters.tsx`): free-text `search` (matches college `name` or `city`, case-insensitive; pressing `Enter` applies), `city` (case-insensitive exact match), `type` (`GOVERNMENT` | `PRIVATE` | `AUTONOMOUS`), `branch` (`CSE` | `AIML` | `IT` | `EC` | `ME` | `CE`), and `maxFee` (`annualFee <= maxFee`).
  - Note: When `branch` or `maxFee` are active, Prisma filters both the colleges (`programs: { some: programFilter }`) AND the nested `programs` list returned inside each college card.
  - Pagination (`CollegePagination.tsx`): page size `10` (API supports up to `20`), resets to page `1` on filter apply/clear, scrolls to top on page change.
- **Fetch Lifecycle:** `CollegeExplorerClient.tsx` triggers queries in `useEffect` with an `AbortController` to cancel superseded requests.
- **Card Metrics (`CollegeCard.tsx`):** Displays college type badge, location, offered `branchCode` pills, lowest annual fee across matching programmes (`From ₹... /yr`), highest average package (`₹...L`), programme count, and `View Details` link.

### 6.3 College Detail Intelligence (`/colleges/[slug]`)

- **Files:** `app/colleges/[slug]/page.tsx`, `components/SaveRouteButton.tsx`, `app/api/colleges/[slug]/route.ts`
- **Data Fetching:** Server Component wrapped in React `cache()` (`getCollege(slug)`) so `generateMetadata` and the page component share one Prisma query per request. Triggers `notFound()` for unknown slugs.
- **Displayed Intelligence:**
  - Demo data notice banner.
  - College badge (`type`), name, `city · state`, optional `affiliation`, optional `overview`, and meta chips (`Hostel Available` / `No Hostel` only if non-null, `approvalStatus`, and `Official Website ↗` validated with `isSafeHttpUrl`).
  - Programme cards ordered by `branchCode` showing degree, duration, `examAccepted` (`JEE Main` / `MP DTE`), annual fee, average package, highest package, placement year, and full cutoff table (`Year`, `Round`, `Category`, `Closing Rank` formatted in `en-IN`, and `ConfidenceBadge`).
- **Action Links:**
  - `Check My Fit →`: Deep-links to `/predictor?branch={branchCode}&city={collegeCity}` to pre-fill the Predictor.
  - `SaveRouteButton`: Pre-hydrated server-side via `initialSaved` (avoiding N+1 client requests on multi-programme pages). Clicking while signed out redirects to `/login`.

### 6.4 Smart Match Predictor (`/predictor`)

- **Files:** `app/predictor/page.tsx`, `components/predictor/PredictorClient.tsx`, `app/api/predictor/route.ts`, `lib/recommendation-engine/calculate-match.ts`
- **Inputs:**
  - `JEE Main Rank *` (positive integer)
  - `Counselling Category` (`GENERAL` default, `OBC`, `EWS`, `SC`, `ST`)
  - `Branch Preferences` (1 to 3 unique branches; dynamic option filtering prevents selecting duplicates across Preference 1/2/3)
  - `Preferred City` (`Any City` or any city in `availableCities`)
  - `Max Annual Fee (₹)` (optional positive integer)
  - `Priority` (`BALANCED`, `PLACEMENTS`, `LOW_FEES`, `BRANCH_FIRST`)
- **URL Hydration & Auto-Run:** Reads `rank`, `branches` (or single `branch`), `city`, `maxFee`, `priority`, and `category` from URL `searchParams`. When valid `rank` and at least one branch are supplied (e.g. clicking `← Back to Predictor` from `/compare`), `PredictorClient` auto-fetches results on mount.
- **Results Presentation:**
  - Top notice banner + summary counts grid (`SAFE`, `TARGET`, `DREAM`).
  - Ordered sections: **Safe** -> **Target** -> **Dream**.
  - Each `RecommendationCard` renders band badge, college link, match score (`/100`), annual fee, avg package, 6–7 visual `ScoreBar` rows, human-readable `reasons` (`✓`) and `warnings` (`⚠`), `Add to Compare` toggle, and `Save Route` toggle.
- **Compare Tray:** Fixed bottom bar appears when `2` or `3` routes are selected (enforces max 3 with warning banner) and builds a `/compare?...` link carrying all predictor parameters.
- **Current Scope Constraint:** Predictor queries `year: 2025` and `round: 1` cutoffs for the selected `category`.

### 6.5 Branch-Level Route Comparison (`/compare`)

- **Files:** `app/compare/page.tsx`, `components/ui/ScoreBar.tsx`
- **Behavior:** Server Component reading `programs` (2–3 comma-separated IDs), `rank`, `branches`, `city`, `maxFee`, `priority`, and `category` from `searchParams`.
- **Guards:**
  - Rejects `< 2` or `> 3` program IDs.
  - Rejects invalid/missing `rank` or empty `preferredBranches`.
  - Runs `calculateMatch` and verifies `compared.length >= 2` *after* eligibility/budget filtering, showing a clean empty-state card with `Back to Predictor` if routes are missing or filtered out.
- **Output:**
  - 2- or 3-column comparison grid showing band badge, college link, match score, closing rank, annual fee, estimated 4-year tuition (`annualFee * 4`), average package, and full `ScoreBar` breakdown.
  - `HIGHLIGHTS SUMMARY` card identifying **Highest Match Score**, **Lowest Four-Year Tuition**, and **Strongest Placement Indicator** (without claiming objective superiority).

### 6.6 Authentication & Student Dashboard (`/signup`, `/login`, `/dashboard`)

- **Files:** `auth.ts`, `app/login/page.tsx`, `app/signup/page.tsx`, `app/dashboard/page.tsx`, `app/api/auth/signup/route.ts`, `app/api/auth/[...nextauth]/route.ts`, `app/api/saved-routes/route.ts`
- **Signup (`POST /api/auth/signup`):**
  - Rate-limited per client IP (`10` attempts / `15` min).
  - Validates `name` (2–100 chars), `email` (valid email, ≤ 255 chars, lowercased), `password` (8–72 chars).
  - Hashes password with `bcryptjs` (salt rounds `10`). Rejects duplicate emails with HTTP `409`. Redirects to `/login` on UI success.
- **Login (`auth.ts` + `app/login/page.tsx`):**
  - Auth.js v5 `Credentials` provider with `session: { strategy: "jwt" }` and `trustHost: true`.
  - Rate-limited in `authorize` (`10` attempts / `5` min per normalized email).
  - `jwt` callback refreshes `role`, `name`, and `email` from PostgreSQL on subsequent requests and flags deleted users (`token.invalid = true`) so role promotions/revocations apply immediately without re-login.
- **Dashboard (`app/dashboard/page.tsx`):**
  - `force-dynamic`; unauthenticated visitors redirect to `/login`.
  - Displays `Admin Console` link when `session.user.role === "ADMIN"`.
  - Lists user's `SavedRoute` entries with `2025 / R1 / GENERAL` closing rank, annual fee, average package, college detail link, and inline Server Actions for `Remove` (`revalidatePath("/dashboard")`) and `Logout` (`signOut({ redirectTo: "/login" })`).

### 6.7 Admin Data Console (`/admin`)

- **Files:** `app/admin/page.tsx`, `components/admin/AdminConsoleClient.tsx`, `lib/admin-auth.ts`, `lib/admin-api.ts`, `app/api/admin/**`, `prisma/promote-admin.js`
- **Access Control:**
  - `/admin` redirects unauthenticated requests to `/login` and renders `Access Denied` for non-`ADMIN` users.
  - Every `/api/admin/**` route invokes `verifyAdmin()` (`401` if unauthenticated, `403` if `role !== "ADMIN"`).
- **Management Capabilities (Create & Edit; Delete intentionally excluded from MVP):**
  - **Colleges:** Create (`POST`) and edit (`PATCH`) name, slug (`^[a-z0-9-]+$`), city, state, type, affiliation, approvalStatus, officialWebsite (`http(s)` validated), overview, and tri-state hostelAvailable (`null` / `true` / `false`).
  - **Programmes:** Create (`POST`) and edit (`PATCH`) branchCode, branchName, degree, durationYears (1–10), examAccepted, annualFee, averagePackage, highestPackage (`>= averagePackage`), and placementYear. Uniqueness enforced on `[collegeId, branchCode, examAccepted]`.
  - **Cutoffs & Sources:** Create (`POST`) and edit (`PATCH`) year (2000–2100), round (1–20), category, openingRank (`<= closingRank`), closingRank, sourceTitle, confidence, sourceType, sourceUrl (`http(s)` validated), and sourceNotes. Uniqueness enforced on `[programId, year, round, category]`.
  - **Shared Source Safety:** When updating a cutoff whose `sourceId` is shared by multiple cutoffs (e.g., seeded demo records), `PATCH /api/admin/cutoffs/[id]` clones a dedicated `DataSource` inside `prisma.$transaction` instead of overwriting sibling cutoffs' metadata.

### 6.8 Data Methodology (`/about-data`)

- **Files:** `app/about-data/page.tsx`, `docs/DATA_POLICY.md`
- Documents the current demo dataset status, `Safe` / `Target` / `Dream` band definitions, deterministic scoring factors, confidence badge semantics (`Demo`, `Partially Verified`, `Verified`), planned official sources (DTE MP, official fee disclosures, regulatory/official placement disclosures), and responsible-use guidance.

---

## 7. Recommendation Engine Specification (`calculateMatch`)

Implemented in `lib/recommendation-engine/calculate-match.ts` as a pure, side-effect-free TypeScript function.

### Step 1: Eligibility & Preference Filtering

1. **Branch Filter:** Programme `branchCode` must appear in `input.preferredBranches` (1–3 items). Otherwise skipped.
2. **Cutoff Chance Band (`getChanceBand(rank, closingRank)`):**
   - `safeThreshold = Math.floor(closingRank * 0.85)`
   - `dreamLimit = Math.ceil(closingRank * 1.25)`
   - `rank <= safeThreshold` -> **`SAFE`**
   - `safeThreshold < rank <= closingRank` -> **`TARGET`**
   - `closingRank < rank <= dreamLimit` -> **`DREAM`**
   - `rank > dreamLimit` -> **Excluded**
3. **Budget Exclusion:** If `maxAnnualFee > 0` and `annualFee !== null`:
   - `annualFee > maxAnnualFee * 1.1` -> **Excluded**

### Step 2: Score Breakdown (Max Raw `105`, Clamped to `100`)

| Component | Max Points | Exact Scoring Rules |
| :--- | :---: | :--- |
| **`cutoffFit`** | `35` | `SAFE` = `35`, `TARGET` = `28`, `DREAM` = `18` |
| **`branchFit`** | `25` | 1st preference = `25`, 2nd preference = `20`, 3rd preference = `15` |
| **`budgetFit`** | `15` | `<= maxAnnualFee` = `15`; `<= 1.1 * maxAnnualFee` = `6` (+ warning); no budget or `annualFee === null` = `10` |
| **`locationFit`** | `10` | Exact city match (case-insensitive) = `10`; no city preference = `7`; different city = `4` |
| **`placementFit`** | `10` | `averagePackage >= 6` = `10`; `>= 4` = `7`; `< 4` = `4`; `null` = `0` |
| **`sourceTrust`** | `5` | `VERIFIED` = `5`; `PARTIALLY_VERIFIED` = `3`; `DEMO` or `null` = `1` |
| **`priorityBonus`** | `5` | `PLACEMENTS` (`avg >= 6`) = `5`; `LOW_FEES` (`fee !== null && fee <= 75000`) = `5`; `BRANCH_FIRST` (`index === 0`) = `5`; otherwise `0` |

- `finalScore = Math.min(100, rawScore)`
- **Sort Order:** `finalScore` descending, tie-broken by `annualFee` ascending (`null` treated as `Infinity`).
- **Grouping:** Returned split into `{ dream, target, safe }`.

---

## 8. API Reference

| Method & Path | Auth | Request Input | Response / Notes |
| :--- | :--- | :--- | :--- |
| `GET /api/colleges` | Public | Query: `search`, `city`, `type`, `branch`, `maxFee`, `page` (1+), `limit` (1–20, default 10) | `{ colleges, pagination, dataNotice }`; omits cutoffs/sources for lean explorer payloads |
| `GET /api/colleges/[slug]` | Public | Path: `slug` | `{ college, dataNotice }` with nested `programs` and `cutoffs` (including `source`), or `404` |
| `POST /api/predictor` | Public | JSON: `{ rank, preferredBranches (1..3 unique), preferredCity?, maxAnnualFee?, priority, category? }` | `{ recommendations: { dream, target, safe }, counts, category, notice }` (queries `2025 / R1` cutoffs) |
| `POST /api/auth/signup` | Public (rate-limited) | JSON: `{ name, email, password }` | `200 { success, user }`, `400` validation, `409` duplicate email, `429` rate limit |
| `GET/POST /api/auth/[...nextauth]` | Auth.js | Credentials form/callback & session endpoints | Managed by Auth.js v5 (`auth.ts`) |
| `GET /api/saved-routes` | Session | None | Array of user's `SavedRoute` with `program`, `college`, and `GENERAL/2025/R1` cutoff (`401` if anon) |
| `POST /api/saved-routes` | Session | JSON: `{ programId }` | Idempotent upsert-like save (`200 { success, saved }`), `400` if program missing |
| `DELETE /api/saved-routes` | Session | JSON: `{ programId }` | Deletes matching `(userId, programId)` record (`{ success, count }`) |
| `GET /api/admin/colleges` | `ADMIN` | None | Full nested tree (`College -> Program -> Cutoff -> DataSource`) |
| `POST /api/admin/colleges` | `ADMIN` | JSON: college fields + `officialWebsite` (`http(s)`) | `201` created college or `409` duplicate slug |
| `PATCH /api/admin/colleges/[id]` | `ADMIN` | JSON: partial college fields | `200` updated college, `404` / `409` |
| `POST /api/admin/programs` | `ADMIN` | JSON: programme fields (`highestPackage >= averagePackage`) | `201` created programme, `404` / `409` |
| `PATCH /api/admin/programs/[id]` | `ADMIN` | JSON: partial programme fields | `200` updated programme, `400` / `404` / `409` |
| `POST /api/admin/cutoffs` | `ADMIN` | JSON: cutoff + source fields (`openingRank <= closingRank`) | Creates `DataSource` + `Cutoff` in `$transaction`, `201` |
| `PATCH /api/admin/cutoffs/[id]` | `ADMIN` | JSON: partial cutoff + source fields | Updates or clones shared `DataSource` in `$transaction`, `200` |

---

## 9. Security & Validation Architecture

- **HTTP Response Headers (`next.config.ts`):** Applies `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()` on all routes (`/:path*`).
- **Role-Based Authorization:** Server pages (`/admin`, `/dashboard`) check `auth()`; admin APIs enforce `verifyAdmin()`; user mutations scope `where: { userId: session.user.id }` so users cannot delete another user's saved routes.
- **Session Role Freshness:** `jwt` callback in `auth.ts` checks PostgreSQL on token refresh so promoted/demoted/deleted users reflect DB state immediately.
- **URL & Error Hygiene:** External URLs (`officialWebsite`, `sourceUrl`) are restricted to `http://` and `https://` at API validation (`optionalHttpUrlSchema`) and rendering (`isSafeHttpUrl`). All API `catch` blocks log internally and return generic `"Internal Server Error"` (`500`).
- **Rate Limiting (`lib/rate-limit.ts`):** Sliding/fixed-window in-memory limiter (`MAX_BUCKETS = 5000` with expired-entry pruning) protecting signup (`10 / 15m` per IP) and login (`10 / 5m` per email). *(Note: For multi-region/serverless production scale, replace with Redis/Upstash).*

---

## 10. Design System & Visual Tokens

Defined in `app/globals.css` and `app/layout.tsx`:

- **Fonts:**
  - `.display-heading` -> `Instrument Serif` (`--font-instrument-serif`)
  - Body default -> `Inter` (`--font-inter`)
  - `.data-label` -> `IBM Plex Mono` (`--font-ibm-plex-mono`)
- **Dark Landing Mood:** `--color-midnight` (`#070B14`), `--color-midnight-surface` (`#101827`), `--color-warm-white` (`#F5F3EE`), `--color-route-indigo` (`#4D78FF`), `--color-route-amber` (`#F4B740`), `--color-route-emerald` (`#20B486`).
- **Warm Paper Workspace:** `--color-paper` (`#F7F4EE`), `--color-surface` (`#FFFFFF`), `--color-ink` (`#111827`), `--color-muted` (`#64748B`), `--color-border` (`#E5E0D7`), `--color-primary` (`#2F5BFF`).
- **Status Tokens:** `--color-safe` (`#168866`), `--color-target` (`#D58B18`), `--color-dream` (`#6256D9`), `--color-warning` (`#C85A32`).

---

## 11. Testing & Verification

Unit tests live in `tests/core.test.mjs` and run natively on Node 24 (`npm test`) without extra test-runner dependencies:
- **Engine coverage:** `SAFE`/`TARGET`/`DREAM`/exclusion boundary ranks, exact LNCT Bhopal CSE scoring breakdown (`86/100`), 10% budget tolerance warnings vs `> 110%` exclusion, `PLACEMENTS` priority bonus + score clamping at `100`, fee tie-breaking.
- **Utility coverage:** `formatFee`, `formatPackage`, `isSafeHttpUrl` (blocks `javascript:` and `data:` URIs), and `checkRateLimit` quota enforcement.

Standard pre-commit verification command (PowerShell):

```powershell
npm test; npm run lint; npx tsc --noEmit; npm run build
```

---

## 12. Developer Extension Guide (How to Add New Features)

Use these patterns when expanding ChoicePilot:

1. **Support Multiple Counselling Years, Rounds, or Exams (`MP_DTE`) in Predictor & Compare:**
   - Currently `app/api/predictor/route.ts`, `app/compare/page.tsx`, `app/dashboard/page.tsx`, and `app/api/saved-routes/route.ts` fix `{ year: 2025, round: 1 }`.
   - Add optional `year`, `round`, and `examAccepted` parameters to the Predictor Zod schema (`app/api/predictor/route.ts`), `PredictorClient.tsx`, and `app/compare/page.tsx` (or query the latest available year/round dynamically if omitted).
2. **Add a New Engineering Branch (`BranchCode`):**
   - Update `enum BranchCode` in `prisma/schema.prisma` and run `npx prisma migrate dev`.
   - Add the label/value to `BRANCH_OPTIONS` in `lib/constants.ts`, `BRANCHES` in `components/colleges/CollegeFilters.tsx`, and the `<select>` in `components/admin/AdminConsoleClient.tsx`.
3. **Enable Student Notes on Saved Routes (`SavedRoute.note`):**
   - The `note String?` column already exists in `prisma/schema.prisma`!
   - Add a `PATCH /api/saved-routes` handler (validated with Zod + scoped to `userId: session.user.id`) and an inline note editor on `app/dashboard/page.tsx`.
4. **Add Saved Comparisons or Preference-List Reordering:**
   - Add a `SavedComparison` model (storing ordered `programIds` + snapshot inputs `rank`, `branches`, `category`, `priority`) or an `orderIndex` field on `SavedRoute` for a drag-and-drop counselling choice-filling list.
5. **Add Admin Delete Operations or Audit Logs:**
   - Add `DELETE` handlers under `app/api/admin/**/[id]/route.ts` guarded by `verifyAdmin()`, remembering that `College -> Program -> Cutoff -> SavedRoute` uses `onDelete: Cascade`. Consider an `AuditLog` table before enabling destructive deletes in production.
6. **Upgrade Rate Limiting for Multi-Instance Production:**
   - Replace the in-memory `Map` in `lib/rate-limit.ts` with a distributed store (e.g., Redis / Upstash) keeping the same `checkRateLimit(key, limit, windowMs)` contract.

