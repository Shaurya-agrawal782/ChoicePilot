import type { ZodError } from "zod";

/**
 * Format an annual tuition fee (in INR) into compact Lakhs or Thousands.
 */
export function formatFee(fee: number): string {
  if (fee >= 100000) return `₹${(fee / 100000).toFixed(2)}L`;
  if (fee >= 1000) return `₹${(fee / 1000).toFixed(0)}K`;
  return `₹${fee}`;
}

/**
 * Format a CTC placement package (in LPA).
 */
export function formatPackage(pkg: number): string {
  return `₹${pkg.toFixed(1)}L`;
}

/**
 * Validate that a user-supplied URL uses an http:// or https:// scheme.
 */
export function isSafeHttpUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Build a concise, user-facing validation message from a ZodError.
 */
export function formatZodError(error: ZodError, fallback = "Invalid input data."): string {
  const firstIssue = error.issues[0];
  if (!firstIssue) return fallback;
  const path = firstIssue.path.length > 0 ? `${firstIssue.path.join(".")}: ` : "";
  return `${path}${firstIssue.message}`;
}

