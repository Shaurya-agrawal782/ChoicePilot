import type { Metadata } from "next";
import { Category, DomicileQuota, SeatPool } from "@prisma/client";
import PredictorClient from "@/components/predictor/PredictorClient";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import { getAvailableCities } from "@/lib/colleges";
import {
  BRANCH_OPTIONS,
  PRIORITY_OPTIONS,
  QUOTA_OPTIONS,
  SEAT_POOL_OPTIONS,
} from "@/lib/constants";
import type { Priority } from "@/lib/recommendation-engine/calculate-match";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Smart Match Predictor — ChoicePilot",
  description:
    "Get explainable Dream, Target and Safe programme options based on your JEE Main rank, branch preferences, budget and priorities.",
};

const VALID_BRANCH_SET = new Set<string>(BRANCH_OPTIONS.map((b) => b.value));
const VALID_PRIORITY_SET = new Set<string>(PRIORITY_OPTIONS.map((p) => p.value));
const VALID_CATEGORIES = new Set<string>(Object.values(Category));
const VALID_QUOTAS = new Set<string>(QUOTA_OPTIONS.map((q) => q.value));
const VALID_POOLS = new Set<string>(SEAT_POOL_OPTIONS.map((s) => s.value));

export default async function PredictorPage({
  searchParams,
}: {
  searchParams: Promise<{
    rank?: string;
    branch?: string;
    branches?: string;
    city?: string;
    maxFee?: string;
    priority?: string;
    category?: string;
    quota?: string;
    seatPool?: string;
  }>;
}) {
  const [params, availableCities] = await Promise.all([
    searchParams,
    getAvailableCities(),
  ]);

  const rawBranches = params.branches
    ? params.branches.split(",")
    : params.branch
      ? [params.branch]
      : [];

  const initialBranches = Array.from(
    new Set(rawBranches.filter((b) => VALID_BRANCH_SET.has(b)))
  ).slice(0, 3);

  const parsedRank = params.rank ? parseInt(params.rank, 10) : NaN;
  const initialRank =
    !Number.isNaN(parsedRank) && parsedRank > 0 ? String(parsedRank) : undefined;

  const parsedFee = params.maxFee ? parseInt(params.maxFee, 10) : NaN;
  const initialMaxFee =
    !Number.isNaN(parsedFee) && parsedFee > 0 ? String(parsedFee) : undefined;

  const initialPriority =
    params.priority && VALID_PRIORITY_SET.has(params.priority)
      ? (params.priority as Priority)
      : undefined;

  const initialCategory =
    params.category && VALID_CATEGORIES.has(params.category)
      ? (params.category as Category)
      : undefined;

  const initialQuota =
    params.quota && VALID_QUOTAS.has(params.quota)
      ? (params.quota as DomicileQuota)
      : undefined;

  const initialSeatPool =
    params.seatPool && VALID_POOLS.has(params.seatPool)
      ? (params.seatPool as SeatPool)
      : undefined;

  return (
    <main className="min-h-screen bg-paper text-ink">
      <WorkspaceHeader active="predictor" />

      {/* ── Hero ── */}
      <div className="max-w-7xl mx-auto px-6 md:px-12 pt-12 pb-10 md:pt-16 md:pb-12">
        <span className="data-label text-[10px] sm:text-xs font-semibold tracking-widest text-primary font-mono uppercase bg-primary/10 py-1 px-3 rounded-full">
          Smart Match Engine
        </span>
        <h1 className="display-heading text-3xl sm:text-4xl lg:text-5xl font-normal leading-tight text-ink mt-4">
          Build your counselling route.
        </h1>
        <p className="text-sm sm:text-base text-muted leading-relaxed mt-3 max-w-xl">
          Get explainable Dream, Target and Safe options based on your rank and
          preferences.
        </p>
      </div>

      {/* ── Form + Results ── */}
      <div className="max-w-3xl mx-auto px-6 md:px-12 pb-24">
        <PredictorClient
          availableCities={availableCities}
          initialRank={initialRank}
          initialBranches={initialBranches}
          initialCity={params.city}
          initialMaxFee={initialMaxFee}
          initialPriority={initialPriority}
          initialCategory={initialCategory}
          initialQuota={initialQuota}
          initialSeatPool={initialSeatPool}
        />
      </div>
    </main>
  );
}
