import { auth, signOut } from "@/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import PageIntroBand from "@/components/PageIntroBand";
import PlanningFooter from "@/components/PlanningFooter";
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
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <WorkspaceHeader active="dashboard" />
      <PageIntroBand
        eyebrow="ORDER / STUDENT WORKSPACE"
        title="Your choice list."
        subtitle="Set your preference order, add private notes and prepare your counselling-day sheet."
      />

      <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-10">
        <ChoiceListClient
          initialRoutes={serializedRoutes}
          userName={session.user.name || session.user.email || "Student"}
        />

        <div className="no-print mt-10 pt-5 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-muted">
            Signed in as{" "}
            <span className="font-medium text-ink">
              {session.user.name || session.user.email}
            </span>
          </p>
          <div className="flex items-center gap-4">
            {session.user.role === "ADMIN" && (
              <Link
                href="/admin"
                className="text-[12px] font-semibold text-primary hover:underline"
              >
                Admin console →
              </Link>
            )}
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <button
                type="submit"
                className="text-[12px] font-semibold text-muted hover:text-ink transition-colors"
              >
                Log out
              </button>
            </form>
          </div>
        </div>
      </div>

      <PlanningFooter />
    </main>
  );
}
