import { z } from "zod";
import { parseCsv } from "./csv-parser.ts";
import { isSafeHttpUrl, formatZodError } from "../formatters.ts";

export const COLLEGE_TYPES = ["GOVERNMENT", "PRIVATE", "AUTONOMOUS"] as const;
export const EXAM_TYPES = ["JEE_MAIN", "MP_DTE"] as const;
export const BRANCH_CODES = ["CSE", "AIML", "IT", "EC", "ME", "CE"] as const;
export const CATEGORIES = ["GENERAL", "OBC", "SC", "ST", "EWS"] as const;
export const DOMICILE_QUOTAS = [
  "MP_DOMICILE",
  "ALL_INDIA",
  "OUTSIDE_MP",
  "INSTITUTE_LEVEL",
] as const;
export const SEAT_POOLS = [
  "OPEN",
  "FEMALE",
  "TFW",
  "PWD",
  "DEFENCE",
  "FREEDOM_FIGHTER",
  "OTHER",
] as const;
export const RANK_TYPES = ["CRL", "CATEGORY", "MERIT_INDEX"] as const;
export const SOURCE_TYPES = [
  "OFFICIAL_COUNSELLING",
  "OFFICIAL_COLLEGE",
  "REGULATORY",
  "RANKING",
  "DEMO",
] as const;
export const CONFIDENCE_LEVELS = [
  "VERIFIED",
  "PARTIALLY_VERIFIED",
  "DEMO",
] as const;

export const REQUIRED_CSV_COLUMNS = [
  "college_name",
  "college_slug",
  "city",
  "college_type",
  "branch_code",
  "branch_name",
  "exam_accepted",
  "year",
  "round",
  "category",
  "closing_rank",
  "source_title",
  "source_type",
  "confidence",
] as const;

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const emptyToNull = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? null : val;

const optionalPositiveInt = z.preprocess(
  emptyToNull,
  z.coerce
    .number()
    .int("Must be a whole number")
    .positive("Must be a positive integer")
    .nullable()
    .optional()
);

const optionalPositiveFloat = z.preprocess(
  emptyToNull,
  z.coerce
    .number()
    .finite()
    .positive("Must be a positive number")
    .nullable()
    .optional()
);

const optionalHttpUrl = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .url("Must be a valid URL")
    .refine((val) => isSafeHttpUrl(val), {
      message: "URL must use http:// or https://",
    })
    .nullable()
    .optional()
);

const optionalSha256 = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-f0-9]{64}$/, "source_sha256 must be a 64-character hex SHA-256 digest")
    .nullable()
    .optional()
);

const optionalIsoDate = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: "source_downloaded_at must be a valid ISO date/datetime",
    })
    .nullable()
    .optional()
);

export const cutoffCsvRowSchema = z
  .object({
    college_name: z.string().trim().min(1, "college_name is required").max(150),
    college_slug: z
      .string()
      .trim()
      .min(1, "college_slug is required")
      .max(150)
      .regex(/^[a-z0-9-]+$/, "college_slug must be lowercase alphanumeric and hyphens"),
    city: z.string().trim().min(1, "city is required").max(80),
    state: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).max(80).default("Madhya Pradesh")
    ),
    college_type: z.enum(COLLEGE_TYPES),
    branch_code: z.enum(BRANCH_CODES),
    branch_name: z.string().trim().min(1, "branch_name is required").max(150),
    degree: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).max(50).default("B.Tech")
    ),
    duration_years: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(10).default(4)
    ),
    exam_accepted: z.enum(EXAM_TYPES),
    annual_fee: optionalPositiveInt,
    average_package: optionalPositiveFloat,
    highest_package: optionalPositiveFloat,
    placement_year: z.preprocess(
      emptyToNull,
      z.string().trim().max(20).nullable().optional()
    ),
    counselling_authority: z.preprocess(
      emptyToUndefined,
      z.string().trim().min(1).max(80).default("DTE MP")
    ),
    year: z.coerce.number().int().min(2000).max(2100),
    round: z.coerce.number().int().min(1).max(20),
    category: z.enum(CATEGORIES),
    quota: z.preprocess(
      emptyToUndefined,
      z.enum(DOMICILE_QUOTAS).default("MP_DOMICILE")
    ),
    seat_pool: z.preprocess(
      emptyToUndefined,
      z.enum(SEAT_POOLS).default("OPEN")
    ),
    rank_type: z.preprocess(
      emptyToUndefined,
      z.enum(RANK_TYPES).default("CRL")
    ),
    opening_rank: optionalPositiveInt,
    closing_rank: z.coerce
      .number()
      .int("closing_rank must be an integer")
      .positive("closing_rank must be positive"),
    source_title: z.string().trim().min(1, "source_title is required").max(200),
    source_url: optionalHttpUrl,
    source_type: z.enum(SOURCE_TYPES),
    confidence: z.enum(CONFIDENCE_LEVELS),
    source_sha256: optionalSha256,
    source_downloaded_at: optionalIsoDate,
    source_notes: z.preprocess(
      emptyToNull,
      z.string().trim().max(1000).nullable().optional()
    ),
  })
  .refine(
    (row) =>
      row.opening_rank === null ||
      row.opening_rank === undefined ||
      row.opening_rank <= row.closing_rank,
    {
      message: "opening_rank must be less than or equal to closing_rank",
      path: ["opening_rank"],
    }
  )
  .refine(
    (row) =>
      row.average_package === null ||
      row.average_package === undefined ||
      row.highest_package === null ||
      row.highest_package === undefined ||
      row.highest_package >= row.average_package,
    {
      message: "highest_package must be >= average_package",
      path: ["highest_package"],
    }
  )
  .refine(
    (row) => row.confidence !== "VERIFIED" || Boolean(row.source_url),
    {
      message: "source_url is required when confidence is VERIFIED",
      path: ["source_url"],
    }
  );

export type ValidatedCutoffRow = z.infer<typeof cutoffCsvRowSchema>;

export interface ValidatedCsvResult {
  rows: Array<{ lineNumber: number; row: ValidatedCutoffRow }>;
  summary: {
    totalRows: number;
    colleges: number;
    programs: number;
    years: number[];
    categories: string[];
    quotas: string[];
    seatPools: string[];
  };
}

/**
 * Parse and validate an entire cutoff CSV string.
 * Rejects missing required columns, invalid rows, conflicting college metadata,
 * and duplicate cutoff keys (college_slug, branch_code, exam_accepted, year, round, category, quota, seat_pool).
 */
export function parseAndValidateCutoffCsv(csvText: string): ValidatedCsvResult {
  const { headers, rows } = parseCsv(csvText);

  const missingHeaders = REQUIRED_CSV_COLUMNS.filter(
    (col) => !headers.includes(col)
  );
  if (missingHeaders.length > 0) {
    throw new Error(
      `CSV is missing required column(s): ${missingHeaders.join(", ")}`
    );
  }

  if (rows.length === 0) {
    throw new Error("CSV contains headers but zero data rows.");
  }

  const errors: string[] = [];
  const validated: Array<{ lineNumber: number; row: ValidatedCutoffRow }> = [];
  const seenCutoffKeys = new Map<string, number>();
  const collegeMetaBySlug = new Map<
    string,
    { name: string; city: string; type: string; lineNumber: number }
  >();

  for (const { lineNumber, data } of rows) {
    const parsed = cutoffCsvRowSchema.safeParse(data);
    if (!parsed.success) {
      errors.push(`Line ${lineNumber}: ${formatZodError(parsed.error)}`);
      continue;
    }

    const row = parsed.data;
    const cutoffKey = [
      row.college_slug,
      row.branch_code,
      row.exam_accepted,
      row.year,
      row.round,
      row.category,
      row.quota,
      row.seat_pool,
    ].join("|");

    const previousLine = seenCutoffKeys.get(cutoffKey);
    if (previousLine !== undefined) {
      errors.push(
        `Line ${lineNumber}: duplicate cutoff entry (${cutoffKey}), first seen on line ${previousLine}.`
      );
      continue;
    }
    seenCutoffKeys.set(cutoffKey, lineNumber);

    const existingCollege = collegeMetaBySlug.get(row.college_slug);
    if (existingCollege) {
      if (
        existingCollege.city.toLowerCase() !== row.city.toLowerCase() ||
        existingCollege.type !== row.college_type
      ) {
        errors.push(
          `Line ${lineNumber}: conflicting college metadata for "${row.college_slug}" vs line ${existingCollege.lineNumber} (city/type mismatch).`
        );
        continue;
      }
    } else {
      collegeMetaBySlug.set(row.college_slug, {
        name: row.college_name,
        city: row.city,
        type: row.college_type,
        lineNumber,
      });
    }

    validated.push({ lineNumber, row });
  }

  if (errors.length > 0) {
    const preview = errors.slice(0, 10).join("\n");
    const suffix =
      errors.length > 10 ? `\n...and ${errors.length - 10} more error(s).` : "";
    throw new Error(`CSV validation failed:\n${preview}${suffix}`);
  }

  const programKeys = new Set(
    validated.map(
      ({ row }) => `${row.college_slug}|${row.branch_code}|${row.exam_accepted}`
    )
  );
  const years = Array.from(new Set(validated.map(({ row }) => row.year))).sort(
    (a, b) => a - b
  );
  const categories = Array.from(
    new Set(validated.map(({ row }) => row.category))
  ).sort();
  const quotas = Array.from(
    new Set(validated.map(({ row }) => row.quota))
  ).sort();
  const seatPools = Array.from(
    new Set(validated.map(({ row }) => row.seat_pool))
  ).sort();

  return {
    rows: validated,
    summary: {
      totalRows: validated.length,
      colleges: collegeMetaBySlug.size,
      programs: programKeys.size,
      years,
      categories,
      quotas,
      seatPools,
    },
  };
}
