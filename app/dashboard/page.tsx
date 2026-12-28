import { auth, signOut } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { findUserSavedRoutes } from "@/lib/queries/v1-cutoffs";
import ChoiceListClient, {
  type SerializedSavedRoute,
} from "@/components/dashboard/ChoiceListClient";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const savedRoutes = await findUserSavedRoutes(prisma, session.user.id);

  const serializedRoutes: SerializedSavedRoute[] = savedRoutes.map((saved) => ({
    id: saved.id,
    programId: saved.programId,
    note: saved.note,
    orderIndex: saved.orderIndex,
    program: {
      id: saved.program.id,
      branchCode: saved.program.branchCode,
      branchName: saved.program.branchName,
      degree: saved.program.degree,
      examAccepted: saved.program.examAccepted,
      annualFee: saved.program.annualFee,
      averagePackage: saved.program.averagePackage,
      college: {
        name: saved.program.college.name,
        slug: saved.program.college.slug,
        city: saved.program.college.city,
        state: saved.program.college.state,
      },
      closingRank: saved.program.cutoffs[0]?.closingRank ?? null,
    },
  }));

  return (
    <main className="min-h-screen bg-paper text-ink pb-24">
      {/* Header */}
      <div className="no-print border-b border-border/60 bg-surface sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 md:px-12 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 sm:gap-6">
            <Link
              href="/"
              className="data-label text-[10px] font-mono font-semibold tracking-widest text-muted hover:text-ink uppercase transition-colors"
            >
              ChoicePilot
            </Link>
            <Link
              href="/colleges"
              className="hidden sm:inline data-label text-[10px] font-mono font-semibold text-muted hover:text-ink transition-colors uppercase tracking-widest"
            >
              Colleges
            </Link>
            <Link
              href="/predictor"
              className="hidden sm:inline data-label text-[10px] font-mono font-semibold text-muted hover:text-ink transition-colors uppercase tracking-widest"
            >
              Predictor
            </Link>
            <Link
              href="/about-data"
              className="hidden md:inline data-label text-[10px] font-mono font-semibold text-muted hover:text-ink transition-colors uppercase tracking-widest"
            >
              Data Policy
            </Link>
          </div>
          <div className="flex items-center gap-4 sm:gap-6">
            {session.user.role === "ADMIN" && (
              <Link
                href="/admin"
                className="data-label text-xs font-mono font-semibold text-primary hover:text-primary/80 transition-colors uppercase tracking-wider"
              >
                Admin Console
              </Link>
            )}
            <span className="data-label text-xs font-mono text-muted truncate max-w-[140px] sm:max-w-none">
              {session.user.name || session.user.email}
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button
                type="submit"
                className="data-label text-xs font-mono font-semibold text-muted hover:text-ink transition-colors uppercase tracking-wider"
              >
                Logout
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Title */}
      <div className="no-print max-w-7xl mx-auto px-6 md:px-12 pt-12 pb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <span className="data-label text-[10px] font-mono font-semibold tracking-widest text-muted uppercase block mb-2">
            COUNSELLING WORKSPACE
          </span>
          <h1 className="display-heading text-3xl sm:text-4xl font-normal leading-tight text-ink">
            Ordered Choice List.
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/colleges"
            className="inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-ink bg-surface border border-border hover:bg-border/10 rounded-full transition-colors"
          >
            Explore Colleges
          </Link>
          <Link
            href="/predictor"
            className="inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-surface bg-primary hover:bg-primary/95 rounded-full transition-colors"
          >
            Generate Predictor Route
          </Link>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 md:px-12">
        <ChoiceListClient
          initialRoutes={serializedRoutes}
          userName={session.user.name || session.user.email || "Student"}
        />
      </div>
    </main>
  );
}
