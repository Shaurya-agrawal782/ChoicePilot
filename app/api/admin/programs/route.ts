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

const programSchema = z
  .object({
    collegeId: z.string().min(1, "College ID is required"),
    branchCode: z.nativeEnum(BranchCode),
    branchName: z.string().trim().min(1, "Branch name is required").max(150),
    degree: z.string().trim().min(1).max(50).default("B.Tech"),
    durationYears: z.number().int().min(1).max(10).default(4),
    annualFee: z.number().int().positive().nullable().optional(),
    examAccepted: z.nativeEnum(ExamType),
    averagePackage: z.number().positive().nullable().optional(),
    highestPackage: z.number().positive().nullable().optional(),
    placementYear: z.string().trim().max(20).nullable().optional(),
  })
  .refine(
    (d) =>
      d.averagePackage == null ||
      d.highestPackage == null ||
      d.highestPackage >= d.averagePackage,
    {
      message: "Highest package must be greater than or equal to average package.",
      path: ["highestPackage"],
    }
  );

export async function POST(req: NextRequest) {
  const authCheck = await verifyAdmin();
  if (authCheck.error) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const body = await parseJsonBody(req);
  if (body === null) return badJsonResponse();

  const parsed = programSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const data = parsed.data;

  try {
    const collegeExists = await prisma.college.findUnique({
      where: { id: data.collegeId },
    });
    if (!collegeExists) {
      return NextResponse.json({ error: "College not found" }, { status: 404 });
    }

    const existing = await prisma.program.findUnique({
      where: {
        collegeId_branchCode_examAccepted: {
          collegeId: data.collegeId,
          branchCode: data.branchCode,
          examAccepted: data.examAccepted,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          error:
            "Program with this branch and exam type already exists for this college",
        },
        { status: 409 }
      );
    }

    const program = await prisma.program.create({
      data: {
        collegeId: data.collegeId,
        branchCode: data.branchCode,
        branchName: data.branchName,
        degree: data.degree,
        durationYears: data.durationYears,
        annualFee: data.annualFee ?? null,
        examAccepted: data.examAccepted,
        averagePackage: data.averagePackage ?? null,
        highestPackage: data.highestPackage ?? null,
        placementYear: data.placementYear || null,
      },
    });

    revalidateCatalog();
    return NextResponse.json(program, { status: 201 });
  } catch (error) {
    return internalErrorResponse("Admin programs POST error", error);
  }
}
