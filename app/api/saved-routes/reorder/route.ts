import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatZodError } from "@/lib/formatters";
import { validateReorderProgramIds } from "@/lib/choice-list";

const reorderSchema = z.object({
  programIds: z
    .array(z.string().min(1, "Program ID is required."))
    .min(1, "At least one route is required to reorder."),
});

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = reorderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: formatZodError(parsed.error, "Invalid reorder request."),
        details: parsed.error.format(),
      },
      { status: 400 }
    );
  }

  const { programIds } = parsed.data;

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const existingRoutes = await tx.savedRoute.findMany({
        where: { userId: session.user.id },
        select: { id: true, programId: true },
      });

      const validation = validateReorderProgramIds(
        existingRoutes.map((r) => r.programId),
        programIds
      );
      if (!validation.ok) {
        return { error: validation.error, status: 400 as const };
      }

      const idByProgram = new Map(
        existingRoutes.map((r) => [r.programId, r.id])
      );

      await Promise.all(
        programIds.map((programId, index) => {
          const savedId = idByProgram.get(programId);
          if (!savedId) {
            throw new Error("Missing saved route during reorder.");
          }
          return tx.savedRoute.update({
            where: { id: savedId },
            data: { orderIndex: index },
          });
        })
      );

      return { status: 200 as const };
    });

    if ("error" in outcome) {
      return NextResponse.json(
        { error: outcome.error },
        { status: outcome.status }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Saved routes reorder error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
