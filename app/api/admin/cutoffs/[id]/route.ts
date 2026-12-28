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

const cutoffUpdateSchema = z.object({
  year: z.number().int().min(2000).max(2100).optional(),
  round: z.number().int().min(1).max(20).optional(),
  category: z.nativeEnum(Category).optional(),
  quota: z.nativeEnum(DomicileQuota).optional(),
  seatPool: z.nativeEnum(SeatPool).optional(),
  rankType: z.nativeEnum(RankType).optional(),
  openingRank: z.number().int().positive().nullable().optional(),
  closingRank: z.number().int().positive("Closing rank must be positive").optional(),
  sourceTitle: z.string().trim().min(1, "Source title is required").max(200).optional(),
  sourceType: z.nativeEnum(SourceType).optional(),
  confidence: z.nativeEnum(ConfidenceLevel).optional(),
  sourceUrl: optionalHttpUrlSchema,
  sourceNotes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await verifyAdmin();
  if (authCheck.error) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const { id } = await params;

  const body = await parseJsonBody(req);
  if (body === null) return badJsonResponse();

  const parsed = cutoffUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const data = parsed.data;

  try {
    const cutoffExists = await prisma.cutoff.findUnique({
      where: { id },
      include: { source: true },
    });
    if (!cutoffExists) {
      return NextResponse.json({ error: "Cutoff record not found" }, { status: 404 });
    }

    const nextOpeningRank =
      data.openingRank !== undefined
        ? data.openingRank
        : cutoffExists.openingRank;
    const nextClosingRank = data.closingRank ?? cutoffExists.closingRank;

    if (
      nextOpeningRank !== null &&
      nextOpeningRank !== undefined &&
      nextOpeningRank > nextClosingRank
    ) {
      return NextResponse.json(
        { error: "Opening rank must be less than or equal to closing rank." },
        { status: 400 }
      );
    }

    const programId = cutoffExists.programId;
    const nextYear = data.year ?? cutoffExists.year;
    const nextRound = data.round ?? cutoffExists.round;
    const nextCategory = data.category ?? cutoffExists.category;
    const nextQuota = data.quota ?? cutoffExists.quota;
    const nextSeatPool = data.seatPool ?? cutoffExists.seatPool;

    if (
      (data.year && data.year !== cutoffExists.year) ||
      (data.round && data.round !== cutoffExists.round) ||
      (data.category && data.category !== cutoffExists.category) ||
      (data.quota && data.quota !== cutoffExists.quota) ||
      (data.seatPool && data.seatPool !== cutoffExists.seatPool)
    ) {
      const duplicate = await prisma.cutoff.findUnique({
        where: {
          programId_year_round_category_quota_seatPool: {
            programId,
            year: nextYear,
            round: nextRound,
            category: nextCategory,
            quota: nextQuota,
            seatPool: nextSeatPool,
          },
        },
      });
      if (duplicate) {
        return NextResponse.json(
          {
            error:
              "Cutoff record for this year, round, category, quota, and seat pool already exists for this program",
          },
          { status: 409 }
        );
      }
    }

    const hasSourceChanges =
      data.sourceTitle !== undefined ||
      data.sourceUrl !== undefined ||
      data.sourceType !== undefined ||
      data.confidence !== undefined ||
      data.sourceNotes !== undefined ||
      data.year !== undefined;

    const updatedCutoff = await prisma.$transaction(async (tx) => {
      let nextSourceId = cutoffExists.sourceId;

      if (hasSourceChanges) {
        if (cutoffExists.sourceId && cutoffExists.source) {
          const refCount = await tx.cutoff.count({
            where: { sourceId: cutoffExists.sourceId },
          });

          if (refCount > 1) {
            const clonedSource = await tx.dataSource.create({
              data: {
                title: data.sourceTitle ?? cutoffExists.source.title,
                url:
                  data.sourceUrl !== undefined
                    ? data.sourceUrl || null
                    : cutoffExists.source.url,
                sourceType: data.sourceType ?? cutoffExists.source.sourceType,
                academicYear:
                  data.year !== undefined
                    ? String(data.year)
                    : cutoffExists.source.academicYear,
                confidence: data.confidence ?? cutoffExists.source.confidence,
                notes:
                  data.sourceNotes !== undefined
                    ? data.sourceNotes || null
                    : cutoffExists.source.notes,
              },
            });
            nextSourceId = clonedSource.id;
          } else {
            const dsUpdate: Record<string, unknown> = {};
            if (data.sourceTitle !== undefined) dsUpdate.title = data.sourceTitle;
            if (data.sourceUrl !== undefined) dsUpdate.url = data.sourceUrl || null;
            if (data.sourceType !== undefined) dsUpdate.sourceType = data.sourceType;
            if (data.year !== undefined) dsUpdate.academicYear = String(data.year);
            if (data.confidence !== undefined) dsUpdate.confidence = data.confidence;
            if (data.sourceNotes !== undefined) {
              dsUpdate.notes = data.sourceNotes || null;
            }

            if (Object.keys(dsUpdate).length > 0) {
              await tx.dataSource.update({
                where: { id: cutoffExists.sourceId },
                data: dsUpdate,
              });
            }
          }
        } else if (data.sourceTitle) {
          const newSource = await tx.dataSource.create({
            data: {
              title: data.sourceTitle,
              url: data.sourceUrl || null,
              sourceType: data.sourceType ?? SourceType.DEMO,
              academicYear: String(nextYear),
              confidence: data.confidence ?? ConfidenceLevel.DEMO,
              notes: data.sourceNotes || null,
            },
          });
          nextSourceId = newSource.id;
        }
      }

      return tx.cutoff.update({
        where: { id },
        data: {
          year: data.year,
          round: data.round,
          category: data.category,
          quota: data.quota,
          seatPool: data.seatPool,
          rankType: data.rankType,
          openingRank:
            data.openingRank !== undefined ? data.openingRank : undefined,
          closingRank: data.closingRank,
          sourceId: nextSourceId,
        },
        include: {
          source: true,
        },
      });
    });

    revalidateCatalog();
    return NextResponse.json(updatedCutoff);
  } catch (error) {
    return internalErrorResponse("Admin cutoff PATCH error", error);
  }
}
