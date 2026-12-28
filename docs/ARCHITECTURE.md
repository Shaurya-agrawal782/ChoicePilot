# Architecture Reference

- **Framework:** Next.js App Router (TypeScript, Tailwind CSS v4, Motion)
- **Database & ORM:** PostgreSQL (Neon) with Prisma ORM (`@prisma/adapter-pg` + `pg`)
- **Authentication:** Auth.js v5 (`next-auth`) with Credentials provider and JWT sessions carrying user `id` and `role`
- **Validation:** Zod schemas at API boundaries (`app/api/**`) and client form guards
- **Recommendation Engine:** Deterministic explainable scoring in `lib/recommendation-engine/calculate-match.ts`
- **Data Access:** Server Components (`app/colleges/[slug]`, `app/compare`, `app/dashboard`) and REST Route Handlers (`app/api/**`)
