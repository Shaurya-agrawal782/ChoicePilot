import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyAdmin } from "@/lib/admin-auth";
import { revalidateCatalog } from "@/lib/cache-invalidation";
import {
  badJsonResponse,
  internalErrorResponse,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/admin-api";
import { z } from "zod";
import { BranchCode, ExamType } from "@prisma/client";

const programUpdateSchema = z.object({
  branchCode: z.nativeEnum(BranchCode).optional(),
  branchName: z.string().trim().min(1, "Branch name is required").max(150).optional(),
  degree: z.string().trim().min(1).max(50).optional(),
  durationYears: z.number().int().min(1).max(10).optional(),
  annualFee: z.number().int().positive().nullable().optional(),
  examAccepted: z.nativeEnum(ExamType).optional(),
  averagePackage: z.number().positive().nullable().optional(),
  highestPackage: z.number().positive().nullable().optional(),
  placementYear: z.string().trim().max(20).nullable().optional(),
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

  const parsed = programUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const data = parsed.data;

  try {
    const programExists = await prisma.program.findUnique({
      where: { id },
    });
    if (!programExists) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }

    const nextAvg =
      data.averagePackage !== undefined
        ? data.averagePackage
        : programExists.averagePackage;
    const nextHighest =
      data.highestPackage !== undefined
        ? data.highestPackage
        : programExists.highestPackage;

    if (nextAvg !== null && nextHighest !== null && nextHighest < nextAvg) {
      return NextResponse.json(
        {
          error:
            "Highest package must be greater than or equal to average package.",
        },
        { status: 400 }
      );
    }

    const collegeId = programExists.collegeId;
    const nextBranchCode = data.branchCode ?? programExists.branchCode;
    const nextExamAccepted = data.examAccepted ?? programExists.examAccepted;

    if (
      (data.branchCode && data.branchCode !== programExists.branchCode) ||
      (data.examAccepted && data.examAccepted !== programExists.examAccepted)
    ) {
      const duplicate = await prisma.program.findUnique({
        where: {
          collegeId_branchCode_examAccepted: {
            collegeId,
            branchCode: nextBranchCode,
            examAccepted: nextExamAccepted,
          },
        },
      });
      if (duplicate) {
        return NextResponse.json(
          {
            error:
              "Program with this branch and exam type already exists for this college",
          },
          { status: 409 }
        );
      }
    }

    const updated = await prisma.program.update({
      where: { id },
      data: {
        branchCode: data.branchCode,
        branchName: data.branchName,
        degree: data.degree,
        durationYears: data.durationYears,
        annualFee: data.annualFee !== undefined ? data.annualFee : undefined,
        examAccepted: data.examAccepted,
        averagePackage:
          data.averagePackage !== undefined ? data.averagePackage : undefined,
        highestPackage:
          data.highestPackage !== undefined ? data.highestPackage : undefined,
        placementYear:
          data.placementYear !== undefined
            ? data.placementYear || null
            : undefined,
      },
    });

    revalidateCatalog();
    return NextResponse.json(updated);
  } catch (error) {
    return internalErrorResponse("Admin program PATCH error", error);
  }
}
