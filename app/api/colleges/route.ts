import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { CollegeType, BranchCode } from "@prisma/client";
import { formatZodError } from "@/lib/formatters";
import { searchCollegesCatalog } from "@/lib/colleges";

const querySchema = z.object({
  search: z.string().trim().max(120).optional(),
  city: z.string().trim().max(80).optional(),
  type: z.nativeEnum(CollegeType).optional(),
  branch: z.nativeEnum(BranchCode).optional(),
  maxFee: z.preprocess(
    (val) => (val ? Number(val) : undefined),
    z.number().positive().optional()
  ),
  page: z.preprocess(
    (val) => (val ? Number(val) : undefined),
    z.number().int().positive().default(1)
  ),
  limit: z.preprocess(
    (val) => (val ? Number(val) : undefined),
    z.number().int().positive().max(20).default(10)
  ),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const params = Object.fromEntries(searchParams.entries());

    const parsed = querySchema.safeParse(params);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: formatZodError(parsed.error, "Invalid query parameters."),
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const result = await searchCollegesCatalog(parsed.data);

    return NextResponse.json({
      ...result,
      dataNotice:
        "Historical DTE MP counselling data — verify official current-year circulars before counselling.",
    });
  } catch (error) {
    console.error("API error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
