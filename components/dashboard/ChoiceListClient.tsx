"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Download, GripVertical, Printer, Trash2 } from "lucide-react";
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

  // Note editing
  const [editingNoteProgramId, setEditingNoteProgramId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  // Compare selection (2–3 routes)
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

  const handlePrint = () => {
    window.print();
  };

  if (routes.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-2xl p-8 sm:p-12 text-center max-w-xl mx-auto mt-8">
        <p className="text-sm text-muted mb-6 leading-relaxed">
          No routes saved yet. Explore colleges or generate a route to build your ordered counselling choice list.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            href="/colleges"
            className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
          >
            Explore Colleges
          </Link>
          <span className="text-border">|</span>
          <Link
            href="/predictor"
            className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
          >
            Predictor
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Print-only clean header */}
      <div className="print-only mb-6 pb-4 border-b border-ink/20">
        <p className="data-label text-xs font-mono uppercase tracking-widest text-muted">
          CHOICEPILOT — ORDERED COUNSELLING CHOICE SHEET
        </p>
        <h2 className="display-heading text-2xl text-ink mt-1">
          Preference Order ({routes.length} choices)
        </h2>
        <p className="data-label text-xs font-mono text-muted mt-1">
          Prepared for: {userName} · Exported{" "}
          {new Date().toLocaleDateString("en-IN")} · MP-Domicile / Open-Pool (2025 R1 reference)
        </p>
      </div>

      {/* Action & status toolbar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface border border-border rounded-2xl px-5 py-4 mb-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <span className="data-label text-[10px] font-mono font-semibold uppercase tracking-widest text-muted">
            {routes.length} Preference{routes.length !== 1 ? "s" : ""} · Drag or use arrows to prioritize
          </span>
          {orderStatus && (
            <span
              className={`data-label text-[10px] font-mono px-2.5 py-0.5 rounded-full border ${
                savingOrder
                  ? "text-target bg-target/8 border-target/20"
                  : "text-safe bg-safe/8 border-safe/20"
              }`}
            >
              {orderStatus}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {compareIds.length >= 2 && (
            <Link
              href={`/compare?programs=${encodeURIComponent(
                compareIds.join(",")
              )}&source=dashboard`}
              prefetch={false}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider rounded-full bg-primary text-surface hover:bg-primary/90 transition-colors"
            >
              Compare Selected ({compareIds.length})
            </Link>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider rounded-full border border-border text-ink bg-paper hover:bg-border/20 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider rounded-full border border-border text-ink bg-paper hover:bg-border/20 transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Sheet
          </button>
        </div>
      </div>

      {error && (
        <div className="no-print bg-warning/5 border border-warning/20 rounded-xl px-4 py-3 mb-5">
          <p className="data-label text-xs font-mono text-warning">{error}</p>
        </div>
      )}

      {/* Ordered Choice List */}
      <ol className="flex flex-col gap-4 list-none p-0 m-0">
        {routes.map((saved, index) => {
          const { program } = saved;
          const isEditingNote = editingNoteProgramId === saved.programId;
          const isCompared = compareIds.includes(saved.programId);
          const isDropTarget = dragOverIndex === index && dragIndex !== index;

          return (
            <li
              key={saved.id}
              draggable
              onDragStart={() => setDragIndex(index)}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverIndex !== index) setDragOverIndex(index);
              }}
              onDragLeave={() => {
                if (dragOverIndex === index) setDragOverIndex(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(index);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setDragOverIndex(null);
              }}
              className={`bg-surface border rounded-2xl p-5 sm:p-6 shadow-sm transition-all break-inside-avoid ${
                isDropTarget
                  ? "border-primary ring-2 ring-primary/20"
                  : dragIndex === index
                    ? "border-primary/50 opacity-70"
                    : "border-border"
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                {/* Left: Priority badge, drag handle & college details */}
                <div className="flex items-start gap-4 flex-1 min-w-0">
                  <div className="flex flex-col items-center gap-1.5 shrink-0 pt-0.5">
                    <span className="data-label inline-flex items-center justify-center w-9 h-9 rounded-xl bg-primary/10 border border-primary/25 text-primary font-mono text-sm font-bold">
                      #{index + 1}
                    </span>
                    <span
                      className="no-print text-muted/60 cursor-grab active:cursor-grabbing"
                      title="Drag to reorder"
                      aria-hidden="true"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/colleges/${program.college.slug}`}
                        className="text-base sm:text-lg font-semibold text-ink hover:text-primary transition-colors leading-tight"
                      >
                        {program.college.name}
                      </Link>
                      <span className="data-label text-[10px] font-mono px-2 py-0.5 rounded-full bg-paper border border-border text-ink">
                        {program.branchCode}
                      </span>
                    </div>

                    <p className="data-label text-xs font-mono text-muted mt-1">
                      {program.branchName} · {program.degree} ·{" "}
                      {EXAM_LABELS[program.examAccepted] ?? program.examAccepted}
                    </p>
                    <p className="data-label text-[10px] font-mono text-muted/75 mt-0.5">
                      {program.college.city}, {program.college.state}
                    </p>

                    {/* Metrics */}
                    <div className="flex flex-wrap gap-x-6 gap-y-2 mt-4 pt-3 border-t border-border/40">
                      <div>
                        <span className="data-label text-[9px] font-mono text-muted uppercase block">
                          Closing Rank
                        </span>
                        <span className="data-label text-sm font-mono font-semibold text-ink">
                          {program.closingRank
                            ? program.closingRank.toLocaleString("en-IN")
                            : "—"}
                        </span>
                      </div>

                      <div>
                        <span className="data-label text-[9px] font-mono text-muted uppercase block">
                          Annual Fee
                        </span>
                        <span className="data-label text-sm font-mono font-semibold text-ink">
                          {program.annualFee ? formatFee(program.annualFee) : "—"}
                        </span>
                      </div>

                      <div>
                        <span className="data-label text-[9px] font-mono text-muted uppercase block">
                          Avg / Median Pkg
                        </span>
                        <span className="data-label text-sm font-mono font-semibold text-safe">
                          {program.averagePackage
                            ? `₹${program.averagePackage.toFixed(1)}L`
                            : "—"}
                        </span>
                      </div>
                    </div>

                    {/* Note display / inline editor */}
                    <div className="mt-3">
                      {isEditingNote ? (
                        <div className="no-print flex flex-col gap-2 mt-2">
                          <textarea
                            rows={2}
                            maxLength={500}
                            aria-label={`Counselling note for ${program.college.name} ${program.branchCode}`}
                            placeholder="Add personal counselling note (e.g. hostel preference, scholarship note)…"
                            value={noteDraft}
                            onChange={(e) => setNoteDraft(e.target.value)}
                            className="w-full bg-paper border border-border rounded-xl px-3 py-2 text-xs text-ink outline-none focus:border-primary resize-none"
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingNoteId === saved.programId}
                              onClick={() => handleSaveNote(saved.programId)}
                              className="px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider rounded-full bg-primary text-surface hover:bg-primary/90 disabled:opacity-60"
                            >
                              {savingNoteId === saved.programId
                                ? "Saving…"
                                : "Save Note"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNoteProgramId(null);
                                setNoteDraft("");
                              }}
                              className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider rounded-full border border-border text-muted hover:text-ink"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : saved.note ? (
                        <div className="flex items-start justify-between gap-3 bg-paper/70 border border-border/60 rounded-xl px-3 py-2">
                          <p className="text-xs text-ink leading-relaxed">
                            <span className="data-label text-[9px] font-mono uppercase text-muted mr-2">
                              Note:
                            </span>
                            {saved.note}
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNoteProgramId(saved.programId);
                              setNoteDraft(saved.note ?? "");
                            }}
                            className="no-print data-label text-[9px] font-mono uppercase text-primary hover:underline shrink-0"
                          >
                            Edit
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteProgramId(saved.programId);
                            setNoteDraft("");
                          }}
                          className="no-print data-label text-[10px] font-mono text-muted hover:text-primary transition-colors"
                        >
                          + Add counselling note
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Controls */}
                <div className="no-print flex flex-wrap lg:flex-col items-center lg:items-end justify-between gap-2.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-border/40">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Move ${program.college.name} ${program.branchCode} up`}
                      disabled={index === 0 || savingOrder}
                      onClick={() => handleMove(index, index - 1)}
                      className="p-2 rounded-lg border border-border bg-paper text-ink hover:border-primary/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${program.college.name} ${program.branchCode} down`}
                      disabled={index === routes.length - 1 || savingOrder}
                      onClick={() => handleMove(index, index + 1)}
                      className="p-2 rounded-lg border border-border bg-paper text-ink hover:border-primary/40 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-paper text-[10px] font-mono uppercase tracking-wider text-ink cursor-pointer hover:border-primary/40">
                      <input
                        type="checkbox"
                        checked={isCompared}
                        onChange={() => toggleCompare(saved.programId)}
                        className="accent-primary"
                      />
                      Compare
                    </label>

                    <button
                      type="button"
                      disabled={removingId === saved.programId}
                      onClick={() => handleRemove(saved.programId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider rounded-full border border-warning/30 text-warning hover:bg-warning/5 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="print-only mt-8 pt-4 border-t border-border/50">
        <p className="data-label text-[10px] font-mono text-muted">
          Verify official DTE MP round-wise schedules and cutoffs before locking final choices.
        </p>
      </div>
    </div>
  );
}
