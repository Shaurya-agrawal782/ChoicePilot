import type { Metadata } from "next";
import { notFound } from "next/navigation";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import PageIntroBand from "@/components/PageIntroBand";
import PlanningFooter from "@/components/PlanningFooter";
import CollegeProfileClient, {
  type ProfileCollege,
} from "@/components/colleges/CollegeProfileClient";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getCollegeBySlug } from "@/lib/colleges";
import { TYPE_LABELS } from "@/lib/constants";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const college = await getCollegeBySlug(slug);
  if (!college) return { title: "College Not Found — ChoicePilot" };
  return {
    title: `${college.name} — ChoicePilot`,
    description: `Cutoffs, fees, and placements for ${college.name} in ${college.city}, ${college.state}.`,
  };
}

export default async function CollegeDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [college, session] = await Promise.all([getCollegeBySlug(slug), auth()]);

  if (!college) {
    notFound();
  }

  let savedProgramIds: string[] = [];
  if (session?.user?.id && college.programs.length > 0) {
    const saved = await prisma.savedRoute.findMany({
      where: {
        userId: session.user.id,
        programId: { in: college.programs.map((p) => p.id) },
      },
      select: { programId: true },
    });
    savedProgramIds = saved.map((s) => s.programId);
  }

  const typeLabel = TYPE_LABELS[college.type] ?? college.type;

  return (
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <WorkspaceHeader active="colleges" />
      <PageIntroBand
        eyebrow="DISCOVER / COLLEGE PROFILE"
        title={college.name}
        subtitle={`${college.city}, ${college.state} · ${typeLabel} engineering college`}
      />

      <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-8 md:py-10">
        <CollegeProfileClient
          college={college as unknown as ProfileCollege}
          savedProgramIds={savedProgramIds}
        />
      </div>

      <PlanningFooter />
    </main>
  );
}
