import type { BranchCode, Category, DomicileQuota, SeatPool } from "@prisma/client";
import type { ChanceBand, Priority } from "@/lib/recommendation-engine/calculate-match";

export const DEFAULT_CITIES = ["Bhopal", "Indore", "Gwalior", "Jabalpur"] as const;

export const TYPE_LABELS: Record<string, string> = {
  GOVERNMENT: "Government",
  PRIVATE: "Private",
  AUTONOMOUS: "Autonomous",
};

export const TYPE_COLORS: Record<string, string> = {
  GOVERNMENT: "text-safe bg-safe/8 border-safe/20",
  PRIVATE: "text-dream bg-dream/8 border-dream/20",
  AUTONOMOUS: "text-target bg-target/8 border-target/20",
};

export const CATEGORY_LABELS: Record<string, string> = {
  GENERAL: "General",
  OBC: "OBC",
  SC: "SC",
  ST: "ST",
  EWS: "EWS",
};

export const CATEGORY_OPTIONS: ReadonlyArray<{ value: Category; label: string }> = [
  { value: "GENERAL", label: "General" },
  { value: "OBC", label: "OBC" },
  { value: "EWS", label: "EWS" },
  { value: "SC", label: "SC" },
  { value: "ST", label: "ST" },
];

export const EXAM_LABELS: Record<string, string> = {
  JEE_MAIN: "JEE Main",
  MP_DTE: "MP DTE",
};

export const QUOTA_LABELS: Record<string, string> = {
  MP_DOMICILE: "MP Domicile",
  ALL_INDIA: "All India",
  OUTSIDE_MP: "Outside MP",
  INSTITUTE_LEVEL: "Institute Level",
};

export const SEAT_POOL_LABELS: Record<string, string> = {
  OPEN: "Open",
  FEMALE: "Female",
  TFW: "TFW",
  PWD: "PwD",
  DEFENCE: "Defence",
  FREEDOM_FIGHTER: "Freedom Fighter",
  OTHER: "Other",
};

export const RANK_TYPE_LABELS: Record<string, string> = {
  CRL: "CRL (Common)",
  CATEGORY: "Category Rank",
  MERIT_INDEX: "Merit Rank",
};

export const QUOTA_OPTIONS: ReadonlyArray<{
  value: DomicileQuota;
  label: string;
}> = [
  { value: "MP_DOMICILE", label: "MP Domicile" },
  { value: "ALL_INDIA", label: "All India" },
];

export const SEAT_POOL_OPTIONS: ReadonlyArray<{
  value: SeatPool;
  label: string;
}> = [
  { value: "OPEN", label: "Open (Default)" },
  { value: "FEMALE", label: "Female" },
  { value: "TFW", label: "TFW (Tuition Fee Waiver)" },
];

export const CONFIDENCE_BADGE_MAP: Record<
  string,
  { label: string; className: string }
> = {
  VERIFIED: {
    label: "Verified",
    className: "text-safe bg-safe/8 border-safe/20",
  },
  PARTIALLY_VERIFIED: {
    label: "Partial",
    className: "text-target bg-target/8 border-target/20",
  },
  DEMO: {
    label: "Demo",
    className: "text-muted bg-border/30 border-border",
  },
};

export const BRANCH_OPTIONS: ReadonlyArray<{ value: BranchCode; label: string }> = [
  { value: "CSE", label: "Computer Science Engineering" },
  { value: "AIML", label: "AI & Machine Learning" },
  { value: "IT", label: "Information Technology" },
  { value: "EC", label: "Electronics & Communication" },
  { value: "ME", label: "Mechanical Engineering" },
  { value: "CE", label: "Civil Engineering" },
];

export const PRIORITY_OPTIONS: ReadonlyArray<{ value: Priority; label: string }> = [
  { value: "BALANCED", label: "Balanced" },
  { value: "PLACEMENTS", label: "Placements" },
  { value: "LOW_FEES", label: "Low Fees" },
  { value: "BRANCH_FIRST", label: "Branch First" },
];

export const BAND_CONFIG: Record<
  ChanceBand,
  { label: string; textClass: string; bgClass: string; borderClass: string }
> = {
  SAFE: {
    label: "SAFE",
    textClass: "text-safe",
    bgClass: "bg-safe/8",
    borderClass: "border-safe/20",
  },
  TARGET: {
    label: "TARGET",
    textClass: "text-target",
    bgClass: "bg-target/8",
    borderClass: "border-target/20",
  },
  DREAM: {
    label: "DREAM",
    textClass: "text-dream",
    bgClass: "bg-dream/8",
    borderClass: "border-dream/20",
  },
};

