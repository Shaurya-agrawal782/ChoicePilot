"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { formatFee } from "@/lib/formatters";
import { EXAM_LABELS } from "@/lib/constants";
import { buildChoiceListCsv, moveItemInList } from "@/lib/choice-list";

export interface SerializedSavedRoute {
  id: string;
  programId: string;
  note: string | null;
  orderIndex: number;
  program: {
    id: string;
    branchCode: string;
    branchName: string;
    degree: string;
    examAccepted: string;
    annualFee: number | null;
    averagePackage: number | null;
    college: {
      name: string;
      slug: string;
      city: string;
      state: string;
    };
    closingRank: number | null;
  };
}

/** Student choice list matching Figma 06 (My Choice List) and 10 (Print Choice Sheet). */
export default function ChoiceListClient({
  initialRoutes,
  userName,
}: {
  initialRoutes: SerializedSavedRoute[];
  userName: string;
}) {
  const [routes, setRoutes] = useState<SerializedSavedRoute[]>(initialRoutes);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [editingNoteProgramId, setEditingNoteProgramId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const persistOrder = async (
    nextRoutes: SerializedSavedRoute[],
    previousRoutes: SerializedSavedRoute[]
  ) => {
    setSavingOrder(true);
    setOrderStatus("Saving order…");
    setError(null);
    try {
      const res = await fetch("/api/saved-routes/reorder", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programIds: nextRoutes.map((r) => r.programId),
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Failed to save preference order.");
      }
      setOrderStatus("Order saved");
    } catch (err) {
      setRoutes(previousRoutes);
      setOrderStatus(null);
      setError(
        err instanceof Error ? err.message : "Failed to save preference order."
      );
    } finally {
      setSavingOrder(false);
    }
  };

  const handleMove = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      toIndex >= routes.length
    ) {
      return;
    }
    const previous = routes;
    const reordered = moveItemInList(routes, fromIndex, toIndex).map(
      (item, idx) => ({ ...item, orderIndex: idx })
    );
    setRoutes(reordered);
    void persistOrder(reordered, previous);
  };

  const handleDrop = (dropIndex: number) => {
    if (dragIndex !== null && dragIndex !== dropIndex) {
      handleMove(dragIndex, dropIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleSaveNote = async (programId: string) => {
    setSavingNoteId(programId);
    setError(null);
    const trimmed = noteDraft.trim();
    const nextNote = trimmed.length > 0 ? trimmed : null;
    const previous = routes;

    setRoutes((prev) =>
      prev.map((r) =>
        r.programId === programId ? { ...r, note: nextNote } : r
      )
    );

    try {
      const res = await fetch("/api/saved-routes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ programId, note: nextNote }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Failed to update note.");
      }
      setEditingNoteProgramId(null);
      setNoteDraft("");
    } catch (err) {
      setRoutes(previous);
      setError(err instanceof Error ? err.message : "Failed to update note.");
    } finally {
      setSavingNoteId(null);
    }
  };

  const handleRemove = async (programId: string) => {
    setRemovingId(programId);
    setError(null);
    const previous = routes;
    const filtered = routes
      .filter((r) => r.programId !== programId)
      .map((item, idx) => ({ ...item, orderIndex: idx }));

    setRoutes(filtered);
    setCompareIds((prev) => prev.filter((id) => id !== programId));

    try {
      const res = await fetch("/api/saved-routes", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ programId }),
      });
      if (!res.ok) {
        throw new Error("Failed to remove saved route.");
      }
    } catch (err) {
      setRoutes(previous);
      setError(
        err instanceof Error ? err.message : "Failed to remove saved route."
      );
    } finally {
      setRemovingId(null);
    }
  };

  const toggleCompare = (programId: string) => {
    setError(null);
    setCompareIds((prev) => {
      if (prev.includes(programId)) {
        return prev.filter((id) => id !== programId);
      }
      if (prev.length >= 3) {
        setError("You can compare at most 3 routes at once.");
        return prev;
      }
      return [...prev, programId];
    });
  };

  const handleExportCsv = () => {
    const csv = buildChoiceListCsv(
      routes.map((r, index) => ({
        priority: index + 1,
        collegeName: r.program.college.name,
        city: r.program.college.city,
        state: r.program.college.state,
        branchName: r.program.branchName,
        branchCode: r.program.branchCode,
        degree: r.program.degree,
        examAccepted:
          EXAM_LABELS[r.program.examAccepted] ?? r.program.examAccepted,
        annualFee: r.program.annualFee,
        averagePackage: r.program.averagePackage,
        closingRank: r.program.closingRank,
        note: r.note,
      }))
    );

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `choicepilot-preference-list-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (routes.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-[16px] p-8 sm:p-12 text-center max-w-xl mx-auto">
        <p className="text-[14px] text-muted mb-6 leading-relaxed">
          No routes saved yet. Explore colleges or run Predictor to build your ordered counselling choice list.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/colleges"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-[9px] border border-border bg-surface hover:bg-tint text-ink text-[13px] font-semibold transition-colors"
          >
            Explore colleges
          </Link>
          <Link
            href="/predictor"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[13px] font-semibold transition-colors"
          >
            Find matches →
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* ── Print-Only Sheet (Figma 10 · Print Choice Sheet) ── */}
      <div className="print-only">
        <div className="pb-6 border-b border-border/80">
          <p className="display-heading text-[26px] text-ink leading-none">
            ChoicePilot
          </p>
          <p className="data-label text-[9px] font-mono uppercase tracking-[0.08em] text-muted mt-1">
            MP COUNSELLING FIELD GUIDE
          </p>
        </div>

        <div className="py-8">
          <p className="data-label text-[10px] font-mono uppercase tracking-[0.08em] text-primary">
            COUNSELLING DAY / PRINT SHEET
          </p>
          <h2 className="display-heading text-[38px] leading-tight tracking-[-0.03em] text-ink mt-2">
            Ordered preference sheet
          </h2>
          <p className="text-[14px] text-muted mt-1">
            A reference for choice filling. This is not an official DTE MP submission.
          </p>
        </div>

        <div className="border border-border rounded-[10px] p-5">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-border">
            <span className="data-label text-[9px] font-mono font-medium uppercase tracking-[0.08em] text-primary">
              DTE MP B.TECH COUNSELLING / STUDENT COPY ({userName})
            </span>
            <span className="data-label text-[9px] font-mono font-medium uppercase tracking-[0.08em] text-ink">
              {String(routes.length).padStart(2, "0")} ORDERED CHOICES
            </span>
          </div>

          <table className="w-full text-left border-collapse mt-2">
            <thead>
              <tr className="border-b border-border text-[11px] font-semibold text-muted">
                <th className="py-2.5 pr-4 w-10">#</th>
                <th className="py-2.5 pr-4">College and branch</th>
                <th className="py-2.5 pr-4">Annual tuition</th>
                <th className="py-2.5 pr-4">Closing rank</th>
                <th className="py-2.5">Personal note</th>
              </tr>
            </thead>
            <tbody>
              {routes.map((saved, index) => (
                <tr
                  key={saved.id}
                  className="border-b border-border/60 last:border-b-0 text-[12px] text-ink align-top"
                >
                  <td className="py-3 pr-4 font-mono font-medium">
                    {String(index + 1).padStart(2, "0")}
                  </td>
                  <td className="py-3 pr-4 font-medium">
                    {saved.program.college.name} · {saved.program.branchCode}
                  </td>
                  <td className="py-3 pr-4 font-mono">
                    {saved.program.annualFee !== null
                      ? formatFee(saved.program.annualFee)
                      : "Not supplied"}
                  </td>
                  <td className="py-3 pr-4 font-mono">
                    {saved.program.closingRank !== null
                      ? saved.program.closingRank.toLocaleString("en-IN")
                      : "Not supplied"}
                  </td>
                  <td className="py-3 text-muted">{saved.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="text-[12px] text-muted mt-5">
          Your list is ordered for reference. Enter your choices on the official DTE MP portal and confirm the final order before locking.
        </p>
        <p className="data-label text-[10px] font-mono text-muted mt-6 pt-3 border-t border-border/70">
          Planning copy only · Exported {new Date().toLocaleDateString("en-IN")} · Verify official DTE MP rounds before locking choices.
        </p>
      </div>

      {/* ── Interactive Screen Workspace (Figma 06 · My Choice List) ── */}
      <div className="no-print grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">
        {/* Left Choice List */}
        <div className="min-w-0">
          {/* Status Strip */}
          <div className="bg-tint border border-border rounded-[14px] px-5 py-3.5 mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="data-label text-[10px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                {String(routes.length).padStart(2, "0")} SAVED CHOICE
                {routes.length !== 1 ? "S" : ""} · PRIVATE
              </p>
              <p className="text-[12px] text-muted mt-0.5">
                Drag or use Up and Down. Select 2–3 choices to compare.
              </p>
            </div>
            {orderStatus && (
              <span
                className={`data-label text-[10px] font-mono font-medium px-2.5 py-1 rounded-[6px] ${
                  savingOrder
                    ? "bg-target-bg text-target"
                    : "bg-mint text-ink"
                }`}
              >
                {orderStatus}
              </span>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="bg-target-bg/70 border border-[#E6C29B] rounded-[12px] px-4 py-3 mb-4"
            >
              <p className="text-[12px] font-medium text-target">{error}</p>
            </div>
          )}

          <ol className="flex flex-col gap-4 list-none p-0 m-0">
            {routes.map((saved, index) => {
              const { program } = saved;
              const isEditingNote = editingNoteProgramId === saved.programId;
              const isCompared = compareIds.includes(saved.programId);
              const isDropTarget = dragOverIndex === index && dragIndex !== index;

              return (
                <motion.li
                  key={saved.id}
                  layout
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                >
                  <div
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverIndex !== index) setDragOverIndex(index);
                    }}
                    onDragLeave={() => setDragOverIndex(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDrop(index);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`bg-surface rounded-[16px] border p-5 transition-colors ${
                      isDropTarget
                        ? "border-primary ring-2 ring-primary/20"
                        : dragIndex === index
                          ? "border-primary/50 opacity-75"
                          : "border-border hover:border-border-strong"
                    }`}
                  >
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[7px] bg-mint text-ink data-label text-[10px] font-mono font-medium cursor-grab active:cursor-grabbing"
                      title="Drag to reorder"
                    >
                      #{index + 1} · ≡
                    </span>

                    <label
                      className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-primary/30 ${
                        isCompared
                          ? "bg-mint text-ink"
                          : "bg-tint text-muted hover:text-ink"
                      }`}
                    >
                      <input
                        type="checkbox"
                        aria-label={`Compare ${program.college.name} ${program.branchCode}`}
                        checked={isCompared}
                        onChange={() => toggleCompare(saved.programId)}
                        className="appearance-none absolute inset-0 w-full h-full cursor-pointer rounded-[6px]"
                      />
                      <span className="pointer-events-none">
                        {isCompared ? "✓ SELECTED" : "SELECT TO COMPARE"}
                      </span>
                    </label>
                  </div>

                  <h2 className="display-heading text-[22px] leading-tight tracking-[-0.02em] text-ink mt-3">
                    <Link
                      href={`/colleges/${program.college.slug}`}
                      className="hover:text-primary transition-colors"
                    >
                      {program.college.name}
                    </Link>
                  </h2>
                  <p className="text-[12px] text-muted mt-0.5">
                    {program.branchCode} · {program.college.city}
                    {program.annualFee !== null
                      ? ` · ${formatFee(program.annualFee)} /yr`
                      : ""}
                    {program.closingRank !== null
                      ? ` · Closing ${program.closingRank.toLocaleString("en-IN")}`
                      : ""}
                  </p>

                  {/* Personal Note Box */}
                  {isEditingNote ? (
                    <div className="mt-4 bg-paper border border-border rounded-[12px] p-3.5">
                      <p className="data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] text-primary mb-2">
                        PERSONAL NOTE
                      </p>
                      <textarea
                        rows={2}
                        maxLength={500}
                        aria-label={`Counselling note for ${program.college.name} ${program.branchCode}`}
                        placeholder="Check hostel availability before locking."
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        className="w-full bg-surface border border-border rounded-[9px] px-3 py-2 text-[13px] text-ink focus:outline-none focus:ring-2 focus:ring-primary/20 resize-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
                        <span className="data-label text-[9px] font-mono text-muted">
                          {noteDraft.length} / 500 CHARACTERS
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteProgramId(null);
                              setNoteDraft("");
                            }}
                            className="px-3 py-1.5 rounded-[8px] border border-border bg-surface text-[11px] font-semibold text-muted hover:text-ink"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingNoteId === saved.programId}
                            onClick={() => handleSaveNote(saved.programId)}
                            className="px-3.5 py-1.5 rounded-[8px] bg-primary hover:bg-primary-hover text-surface text-[11px] font-semibold disabled:opacity-60"
                          >
                            {savingNoteId === saved.programId
                              ? "Saving…"
                              : "Save Note"}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : saved.note ? (
                    <div className="mt-4 bg-paper border border-border rounded-[12px] p-3.5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
                          PERSONAL NOTE
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteProgramId(saved.programId);
                            setNoteDraft(saved.note ?? "");
                          }}
                          className="data-label text-[9px] font-mono font-medium uppercase text-primary hover:underline"
                        >
                          Edit note
                        </button>
                      </div>
                      <p className="text-[13px] text-ink leading-relaxed">
                        {saved.note}
                      </p>
                      <p className="data-label text-[9px] font-mono text-muted mt-1.5">
                        {saved.note.length} / 500 CHARACTERS
                      </p>
                    </div>
                  ) : null}

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center gap-2 mt-4">
                    <button
                      type="button"
                      aria-label={`Move ${program.college.name} ${program.branchCode} up`}
                      disabled={index === 0 || savingOrder}
                      onClick={() => handleMove(index, index - 1)}
                      className="inline-flex items-center justify-center px-3 py-1.5 rounded-[8px] border border-border bg-surface hover:bg-tint text-[11px] font-semibold text-ink disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      ↑ Up
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${program.college.name} ${program.branchCode} down`}
                      disabled={index === routes.length - 1 || savingOrder}
                      onClick={() => handleMove(index, index + 1)}
                      className="inline-flex items-center justify-center px-3 py-1.5 rounded-[8px] border border-border bg-surface hover:bg-tint text-[11px] font-semibold text-ink disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                    >
                      ↓ Down
                    </button>

                    {!saved.note && !isEditingNote && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteProgramId(saved.programId);
                          setNoteDraft("");
                        }}
                        className="inline-flex items-center justify-center px-3 py-1.5 rounded-[8px] border border-border bg-surface hover:bg-tint text-[11px] font-semibold text-ink transition-colors"
                      >
                        + Add counselling note
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={removingId === saved.programId}
                      onClick={() => handleRemove(saved.programId)}
                      className="inline-flex items-center justify-center px-3 py-1.5 rounded-[8px] border border-border bg-surface hover:bg-target-bg/60 hover:border-[#E6C29B] hover:text-target text-[11px] font-semibold text-ink transition-colors disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </div>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        </div>

        {/* Right Sticky Export Panel */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-[84px]">
          <div className="bg-surface border border-border rounded-[16px] p-5">
            <h2 className="display-heading text-[22px] leading-tight tracking-[-0.02em] text-ink">
              Ready for counselling day?
            </h2>
            <p className="text-[13px] text-muted leading-relaxed mt-1.5">
              Export your order exactly as shown, including fee, closing rank and notes.
            </p>

            <div className="flex flex-col gap-2.5 mt-4">
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-[9px] bg-primary hover:bg-primary-hover text-surface text-[12px] font-semibold transition-colors"
              >
                Print clean choice sheet
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-[9px] border border-border bg-surface hover:bg-tint text-primary text-[12px] font-semibold transition-colors"
              >
                Export CSV ↓
              </button>
            </div>

            <div className="h-px bg-border my-4" />

            {compareIds.length >= 2 ? (
              <Link
                href={`/compare?programs=${encodeURIComponent(
                  compareIds.join(",")
                )}&source=dashboard`}
                prefetch={false}
                className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-[9px] bg-mint hover:bg-safe-bg text-ink text-[12px] font-semibold transition-colors"
              >
                Compare Selected ({compareIds.length}) →
              </Link>
            ) : (
              <div className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded-[9px] bg-tint text-muted text-[12px] font-semibold">
                Select {2 - compareIds.length} to compare
              </div>
            )}
          </div>

          <div className="bg-tint border border-border rounded-[16px] p-5">
            <p className="data-label text-[9px] font-mono font-medium uppercase tracking-[0.06em] text-primary">
              PLANNING COPY ONLY
            </p>
            <p className="text-[12px] text-muted leading-relaxed mt-1.5">
              ChoicePilot does not submit choices to the DTE MP portal. Verify current rules and lock choices there.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
