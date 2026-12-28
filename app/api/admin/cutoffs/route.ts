import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdmin } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/cache-invalidation";
import {
  badJsonResponse,
  internalErrorResponse,
  optionalHttpUrlSchema,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/admin-api";
import { z } from "zod";
import {
  Category,
  ConfidenceLevel,
  DomicileQuota,
  RankType,
  SeatPool,
  SourceType,
} from "@prisma/client";

const cutoffSchema = z
  .object({
    programId: z.string().min(1, "Program ID is required"),
    year: z.number().int().min(2000).max(2100),
    round: z.number().int().min(1).max(20),
    category: z.nativeEnum(Category),
    quota: z.nativeEnum(DomicileQuota).default(DomicileQuota.MP_DOMICILE),
    seatPool: z.nativeEnum(SeatPool).default(SeatPool.OPEN),
    rankType: z.nativeEnum(RankType).default(RankType.CRL),
    openingRank: z.number().int().positive().nullable().optional(),
    closingRank: z.number().int().positive("Closing rank must be positive"),
    sourceTitle: z.string().trim().min(1, "Source title is required").max(200),
    sourceType: z.nativeEnum(SourceType),
    confidence: z.nativeEnum(ConfidenceLevel),
    sourceUrl: optionalHttpUrlSchema,
    sourceNotes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine(
    (d) =>
      d.openingRank === null ||
      d.openingRank === undefined ||
      d.openingRank <= d.closingRank,
    {
      message: "Opening rank must be less than or equal to closing rank.",
      path: ["openingRank"],
    }
  );

export async function POST(req: NextRequest) {
  const authCheck = await verifyAdmin();
  if (authCheck.error) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const body = await parseJsonBody(req);
  if (body === null) return badJsonResponse();

  const parsed = cutoffSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const data = parsed.data;

  try {
    const programExists = await prisma.program.findUnique({
      where: { id: data.programId },
    });
    if (!programExists) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }

    const existing = await prisma.cutoff.findUnique({
      where: {
        programId_year_round_category_quota_seatPool: {
          programId: data.programId,
          year: data.year,
          round: data.round,
          category: data.category,
          quota: data.quota,
          seatPool: data.seatPool,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          error:
            "Cutoff record for this year, round, category, quota, and seat pool already exists for this program",
        },
        { status: 409 }
      );
    }

    const cutoff = await prisma.$transaction(async (tx) => {
      const dataSource = await tx.dataSource.create({
        data: {
          title: data.sourceTitle,
          url: data.sourceUrl || null,
          sourceType: data.sourceType,
          academicYear: String(data.year),
          confidence: data.confidence,
          notes: data.sourceNotes || null,
        },
      });

      return tx.cutoff.create({
        data: {
          programId: data.programId,
          sourceId: dataSource.id,
          year: data.year,
          round: data.round,
          category: data.category,
          quota: data.quota,
          seatPool: data.seatPool,
          rankType: data.rankType,
          openingRank: data.openingRank ?? null,
          closingRank: data.closingRank,
        },
        include: {
          source: true,
        },
      });
    });

    revalidateCatalog();
    return NextResponse.json(cutoff, { status: 201 });
  } catch (error) {
    return internalErrorResponse("Admin cutoffs POST error", error);
  }
}
