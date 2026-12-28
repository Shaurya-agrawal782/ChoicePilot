import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isSafeHttpUrl, formatZodError } from "@/lib/formatters";

/**
 * Zod validator for optional nullable URLs restricted to http:// or https://.
 * Empty strings are normalized to null.
 */
export const optionalHttpUrlSchema = z.preprocess(
  (val) => (typeof val === "string" && val.trim() === "" ? null : val),
  z
    .string()
    .trim()
    .url("Must be a valid URL (including https:// or http://)")
    .refine((val) => isSafeHttpUrl(val), {
      message: "URL must use http:// or https://",
    })
    .nullable()
    .optional()
);

/**
 * Parse a JSON request body safely, returning null when invalid JSON is sent.
 */
export async function parseJsonBody(req: NextRequest): Promise<unknown | null> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

export function badJsonResponse() {
  return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
}

export function validationErrorResponse(error: z.ZodError) {
  return NextResponse.json(
    { error: formatZodError(error), details: error.format() },
    { status: 400 }
  );
}

export function internalErrorResponse(context: string, error: unknown) {
  console.error(`${context}:`, error);
  return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
}

