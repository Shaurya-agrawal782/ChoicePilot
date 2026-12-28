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
import { CollegeType } from "@prisma/client";

const collegeSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(150),
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required")
    .max(150)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric and hyphens only"),
  city: z.string().trim().min(1, "City is required").max(80),
  state: z.string().trim().min(1).max(80).default("Madhya Pradesh"),
  type: z.nativeEnum(CollegeType),
  affiliation: z.string().trim().max(200).nullable().optional(),
  approvalStatus: z.string().trim().max(200).nullable().optional(),
  officialWebsite: optionalHttpUrlSchema,
  overview: z.string().trim().max(2000).nullable().optional(),
  hostelAvailable: z.boolean().nullable().optional(),
});

export async function GET() {
  const authCheck = await verifyAdmin();
  if (authCheck.error) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  try {
    const colleges = await prisma.college.findMany({
      include: {
        programs: {
          orderBy: { branchCode: "asc" },
          include: {
            cutoffs: {
              orderBy: [
                { year: "desc" },
                { round: "asc" },
                { quota: "asc" },
                { seatPool: "asc" },
                { category: "asc" },
              ],
              include: {
                source: true,
              },
            },
          },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(colleges);
  } catch (error) {
    return internalErrorResponse("Admin colleges GET error", error);
  }
}

export async function POST(req: NextRequest) {
  const authCheck = await verifyAdmin();
  if (authCheck.error) {
    return NextResponse.json({ error: authCheck.error }, { status: authCheck.status });
  }

  const body = await parseJsonBody(req);
  if (body === null) return badJsonResponse();

  const parsed = collegeSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const data = parsed.data;

  try {
    const existing = await prisma.college.findUnique({
      where: { slug: data.slug },
    });

    if (existing) {
      return NextResponse.json({ error: "Slug already exists" }, { status: 409 });
    }

    const college = await prisma.college.create({
      data: {
        name: data.name,
        slug: data.slug,
        city: data.city,
        state: data.state,
        type: data.type,
        affiliation: data.affiliation || null,
        approvalStatus: data.approvalStatus || null,
        officialWebsite: data.officialWebsite || null,
        overview: data.overview || null,
        hostelAvailable: data.hostelAvailable ?? null,
      },
    });

    revalidateCatalog();
    return NextResponse.json(college, { status: 201 });
  } catch (error) {
    return internalErrorResponse("Admin colleges POST error", error);
  }
}
