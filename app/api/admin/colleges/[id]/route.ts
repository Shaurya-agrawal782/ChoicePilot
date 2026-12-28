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

const collegeUpdateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(150).optional(),
  slug: z
    .string()
    .trim()
    .min(1, "Slug is required")
    .max(150)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric and hyphens only")
    .optional(),
  city: z.string().trim().min(1, "City is required").max(80).optional(),
  state: z.string().trim().min(1).max(80).optional(),
  type: z.nativeEnum(CollegeType).optional(),
  affiliation: z.string().trim().max(200).nullable().optional(),
  approvalStatus: z.string().trim().max(200).nullable().optional(),
  officialWebsite: optionalHttpUrlSchema,
  overview: z.string().trim().max(2000).nullable().optional(),
  hostelAvailable: z.boolean().nullable().optional(),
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

  const parsed = collegeUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const data = parsed.data;

  try {
    const collegeExists = await prisma.college.findUnique({
      where: { id },
    });
    if (!collegeExists) {
      return NextResponse.json({ error: "College not found" }, { status: 404 });
    }

    if (data.slug && data.slug !== collegeExists.slug) {
      const existing = await prisma.college.findUnique({
        where: { slug: data.slug },
      });
      if (existing) {
        return NextResponse.json({ error: "Slug already exists" }, { status: 409 });
      }
    }

    const updated = await prisma.college.update({
      where: { id },
      data: {
        name: data.name,
        slug: data.slug,
        city: data.city,
        state: data.state,
        type: data.type,
        affiliation:
          data.affiliation !== undefined ? data.affiliation || null : undefined,
        approvalStatus:
          data.approvalStatus !== undefined
            ? data.approvalStatus || null
            : undefined,
        officialWebsite:
          data.officialWebsite !== undefined
            ? data.officialWebsite || null
            : undefined,
        overview:
          data.overview !== undefined ? data.overview || null : undefined,
        hostelAvailable:
          data.hostelAvailable !== undefined ? data.hostelAvailable : undefined,
      },
    });

    revalidateCatalog();
    return NextResponse.json(updated);
  } catch (error) {
    return internalErrorResponse("Admin college PATCH error", error);
  }
}
