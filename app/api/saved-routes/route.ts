import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { formatZodError } from "@/lib/formatters";
import { findUserSavedRoutes } from "@/lib/queries/v1-cutoffs";

const postSchema = z.object({
  programId: z.string().min(1, "Program ID is required."),
  note: z.string().trim().max(500, "Note must be at most 500 characters.").nullable().optional(),
});

const patchSchema = z.object({
  programId: z.string().min(1, "Program ID is required."),
  note: z.string().trim().max(500, "Note must be at most 500 characters.").nullable(),
});

const deleteSchema = z.object({
  programId: z.string().min(1, "Program ID is required."),
});

async function readJson(request: NextRequest) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const saved = await findUserSavedRoutes(prisma, session.user.id);

    return NextResponse.json(saved);
  } catch (error) {
    console.error("Saved routes GET error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await readJson(request);
    if (body === null) {
      return NextResponse.json(
        { error: "Invalid JSON body." },
        { status: 400 }
      );
    }

    const parsed = postSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: formatZodError(parsed.error, "Invalid request."),
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const { programId, note } = parsed.data;

    const program = await prisma.program.findUnique({
      where: { id: programId },
    });

    if (!program) {
      return NextResponse.json(
        { error: "Programme does not exist." },
        { status: 400 }
      );
    }

    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.savedRoute.findUnique({
        where: {
          userId_programId: {
            userId: session.user.id,
            programId,
          },
        },
      });

      if (existing) {
        return existing;
      }

      const agg = await tx.savedRoute.aggregate({
        where: { userId: session.user.id },
        _max: { orderIndex: true },
      });

      const nextOrderIndex = (agg._max.orderIndex ?? -1) + 1;

      return tx.savedRoute.create({
        data: {
          userId: session.user.id,
          programId,
          note: note ? note : null,
          orderIndex: nextOrderIndex,
        },
      });
    });

    return NextResponse.json({ success: true, saved });
  } catch (error) {
    console.error("Saved routes POST error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await readJson(request);
    if (body === null) {
      return NextResponse.json(
        { error: "Invalid JSON body." },
        { status: 400 }
      );
    }

    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: formatZodError(parsed.error, "Invalid request."),
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const { programId, note } = parsed.data;
    const normalizedNote = note && note.length > 0 ? note : null;

    const existing = await prisma.savedRoute.findUnique({
      where: {
        userId_programId: {
          userId: session.user.id,
          programId,
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Saved route not found." },
        { status: 404 }
      );
    }

    const updated = await prisma.savedRoute.update({
      where: { id: existing.id },
      data: { note: normalizedNote },
    });

    return NextResponse.json({ success: true, saved: updated });
  } catch (error) {
    console.error("Saved routes PATCH error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await readJson(request);
    if (body === null) {
      return NextResponse.json(
        { error: "Invalid JSON body." },
        { status: 400 }
      );
    }

    const parsed = deleteSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: formatZodError(parsed.error, "Invalid request."),
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const { programId } = parsed.data;

    const count = await prisma.$transaction(async (tx) => {
      const deleted = await tx.savedRoute.deleteMany({
        where: {
          userId: session.user.id,
          programId,
        },
      });

      if (deleted.count > 0) {
        const remaining = await tx.savedRoute.findMany({
          where: { userId: session.user.id },
          orderBy: [{ orderIndex: "asc" }, { createdAt: "asc" }],
          select: { id: true, orderIndex: true },
        });

        await Promise.all(
          remaining
            .map((item, idx) => ({ item, idx }))
            .filter(({ item, idx }) => item.orderIndex !== idx)
            .map(({ item, idx }) =>
              tx.savedRoute.update({
                where: { id: item.id },
                data: { orderIndex: idx },
              })
            )
        );
      }

      return deleted.count;
    });

    return NextResponse.json({ success: true, count });
  } catch (error) {
    console.error("Saved routes DELETE error:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
