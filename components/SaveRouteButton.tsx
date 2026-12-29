"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

let cachedUserId: string | null = null;
let cachedSavedPromise: Promise<Set<string>> | null = null;

function getSavedProgramIds(userId: string): Promise<Set<string>> {
  if (cachedUserId === userId && cachedSavedPromise) {
    return cachedSavedPromise;
  }
  cachedUserId = userId;
  cachedSavedPromise = fetch("/api/saved-routes")
    .then((res) => {
      if (!res.ok) throw new Error("Unable to fetch saved routes.");
      return res.json();
    })
    .then((data) => {
      const ids = new Set<string>();
      if (Array.isArray(data)) {
        for (const item of data as { programId?: string }[]) {
          if (item.programId) ids.add(item.programId);
        }
      }
      return ids;
    });
  return cachedSavedPromise;
}

export default function SaveRouteButton({
  programId,
  initialSaved,
  labelAdd = "Save Route",
  labelSaved = "Saved",
  variant = "outline",
}: {
  programId: string;
  initialSaved?: boolean;
  labelAdd?: string;
  labelSaved?: string;
  variant?: "outline" | "primary";
}) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [overrideSaved, setOverrideSaved] = useState<boolean | null>(null);
  const isSaved = overrideSaved ?? Boolean(initialSaved);
  const [loading, setLoading] = useState(false);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    if (initialSaved !== undefined) return;
    if (status === "loading") return;
    if (!session?.user?.id) return;

    let active = true;
    getSavedProgramIds(session.user.id)
      .then((ids) => {
        if (active) {
          setOverrideSaved(ids.has(programId));
        }
      })
      .catch((err) => {
        cachedSavedPromise = null;
        console.error("Error fetching saved routes status:", err);
      });

    return () => {
      active = false;
    };
  }, [session?.user?.id, status, programId, initialSaved]);

  const handleToggle = async () => {
    if (!session?.user) {
      router.push("/login");
      return;
    }

    setLoading(true);
    const nextSavedState = !isSaved;
    setOverrideSaved(nextSavedState);
    cachedSavedPromise = null;

    try {
      const res = await fetch("/api/saved-routes", {
        method: nextSavedState ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ programId }),
      });
      if (!res.ok) {
        throw new Error(
          nextSavedState ? "Unable to save route." : "Unable to remove route."
        );
      }
    } catch (err) {
      console.error(err);
      setOverrideSaved(!nextSavedState);
    } finally {
      setLoading(false);
    }
  };

  const savedState = Boolean(session?.user && isSaved);
  const btnClass = savedState
    ? "bg-safe-bg border-[#93C597] text-safe hover:bg-target-bg hover:border-[#E6C29B] hover:text-target"
    : variant === "primary"
      ? "bg-primary border-primary text-surface hover:bg-primary-hover"
      : "bg-surface border-border text-ink hover:bg-tint";

  return (
    <button
      type="button"
      onClick={handleToggle}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      disabled={loading}
      aria-pressed={savedState}
      className={`inline-flex items-center justify-center px-4 py-2 text-[12px] font-semibold rounded-[9px] border transition-colors whitespace-nowrap disabled:opacity-60 ${btnClass}`}
    >
      {savedState ? (hovered ? "Remove" : labelSaved) : labelAdd}
    </button>
  );
}
