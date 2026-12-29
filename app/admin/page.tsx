import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import PageIntroBand from "@/components/PageIntroBand";
import PlanningFooter from "@/components/PlanningFooter";
import AdminConsoleClient from "@/components/admin/AdminConsoleClient";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    return (
      <main className="min-h-screen flex flex-col bg-paper text-ink">
        <WorkspaceHeader mode="admin" />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="bg-surface border border-border rounded-[16px] p-8 max-w-md w-full text-center">
            <span className="inline-flex items-center px-2.5 py-1 rounded-[6px] bg-target-bg text-target data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em]">
              Access Denied
            </span>
            <h1 className="display-heading text-[26px] text-ink mt-5 mb-2">
              Admin privilege required.
            </h1>
            <p className="text-[13px] text-muted mb-6 leading-relaxed">
              Your account does not have administrator permissions. Student accounts cannot view or modify counselling records.
            </p>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center px-5 py-2.5 text-[13px] font-semibold text-surface bg-primary hover:bg-primary-hover rounded-[9px] transition-colors w-full"
            >
              Back to my list
            </Link>
          </div>
        </div>
        <PlanningFooter internal />
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col bg-paper text-ink">
      <WorkspaceHeader mode="admin" />
      <PageIntroBand
        eyebrow="INTERNAL / RESTRICTED"
        title="Data management"
        subtitle="Maintain counselling data and check provenance before publishing."
      />

      <div className="flex-1 w-full max-w-[1280px] mx-auto px-5 md:px-10 py-8">
        {/* Restricted access banner matching Figma 11 */}
        <div className="bg-target-bg border border-[#E6C29B] rounded-[14px] px-5 py-3.5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-target">
              RESTRICTED ACCESS · ADMIN ACCOUNTS ONLY
            </p>
            <p className="text-[13px] text-ink mt-0.5">
              Student accounts cannot view or change these records. Source links and confidence labels are required before verification.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="shrink-0 self-start sm:self-center inline-flex items-center justify-center px-3.5 py-2 rounded-[9px] border border-[#E6C29B] bg-surface hover:bg-paper text-ink text-[12px] font-semibold transition-colors whitespace-nowrap"
          >
            Exit console
          </Link>
        </div>

        <AdminConsoleClient />
      </div>

      <PlanningFooter internal />
    </main>
  );
}
