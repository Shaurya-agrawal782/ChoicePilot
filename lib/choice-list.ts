export interface ChoiceListExportRow {
  priority: number;
  collegeName: string;
  city: string;
  state: string;
  branchName: string;
  branchCode: string;
  degree: string;
  examAccepted: string;
  annualFee: number | null;
  averagePackage: number | null;
  closingRank: number | null;
  note: string | null;
}

/**
 * Return a new array with the item at `fromIndex` moved to `toIndex`.
 */
export function moveItemInList<T>(
  items: readonly T[],
  fromIndex: number,
  toIndex: number
): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return [...items];
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

/**
 * Ensure a reorder payload contains an exact permutation of the user's saved programIds.
 */
export function validateReorderProgramIds(
  existingIds: readonly string[],
  requestedIds: readonly string[]
): { ok: true } | { ok: false; error: string } {
  const uniqueRequested = new Set(requestedIds);
  if (uniqueRequested.size !== requestedIds.length) {
    return { ok: false, error: "Duplicate program IDs in reorder list." };
  }

  const existingSet = new Set(existingIds);
  if (requestedIds.length !== existingSet.size) {
    return {
      ok: false,
      error: "Reorder list must include all currently saved routes.",
    };
  }

  for (const id of requestedIds) {
    if (!existingSet.has(id)) {
      return {
        ok: false,
        error: "Reorder list contains an unknown or unsaved route.",
      };
    }
  }

  return { ok: true };
}

/**
 * Escape a single CSV cell per RFC-4180 while guarding against spreadsheet formula injection.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Build a UTF-8 BOM CSV string representing the student's ordered counselling choice list.
 */
export function buildChoiceListCsv(rows: readonly ChoiceListExportRow[]): string {
  const headers = [
    "Priority",
    "College",
    "City",
    "State",
    "Branch",
    "Branch Code",
    "Degree",
    "Exam",
    "Annual Fee (INR)",
    "Avg Package (LPA)",
    "Closing Rank (2025 R1 MP/Open)",
    "Notes",
  ];

  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.priority,
        row.collegeName,
        row.city,
        row.state,
        row.branchName,
        row.branchCode,
        row.degree,
        row.examAccepted,
        row.annualFee ?? "",
        row.averagePackage !== null ? row.averagePackage.toFixed(1) : "",
        row.closingRank ?? "",
        row.note ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
