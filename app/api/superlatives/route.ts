import prisma from "@/lib/prisma";
import { validateBallot } from "@/lib/superlatives";
import { NextRequest, NextResponse } from "next/server";

type ApiError = { error: string };

/**
 * GET /api/superlatives
 * Өөрийн илгээсэн санал + ангийн сурагчдын нэрсийн жагсаалт (сонгоход туслах).
 */
export async function GET(req: NextRequest) {
  try {
    const name = req.headers.get("x-user-name") ?? "";
    const role = req.headers.get("x-user-role") ?? "USER";

    const [ballot, users] = await Promise.all([
      prisma.superlativeBallot.findUnique({ where: { voterName: name } }),
      prisma.user.findMany({
        where: { name: { not: "admin" }, role: { not: "TEACHER" }, hidden: false },
        select: { name: true, fullName: true },
        orderBy: { fullName: "asc" },
      }),
    ]);

    const students = Array.from(
      new Set(users.map((u) => (u.fullName?.trim() || u.name).replace(/\s+/g, " "))),
    ).sort((a, b) => a.localeCompare(b, "mn"));

    return NextResponse.json({
      isTeacher: role === "TEACHER",
      students,
      answers: ballot?.answers ?? null,
      submittedAt: ballot?.updatedAt ?? null,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}

/**
 * PUT /api/superlatives
 * Body: { answers: [{ categoryId, nominees: [{ fullName, reason }] }] }
 * Бүх категорид 2-3 хүн. Нэг хүн нэг л удаа илгээнэ (дахин илгээвэл 409).
 */
export async function PUT(req: NextRequest) {
  try {
    const name = req.headers.get("x-user-name") ?? "";
    const role = req.headers.get("x-user-role") ?? "USER";
    if (!name) {
      return NextResponse.json({ error: "Unauthorized" } satisfies ApiError, { status: 401 });
    }
    if (role === "TEACHER") {
      return NextResponse.json(
        { error: "Багш санал өгөх боломжгүй" } satisfies ApiError,
        { status: 403 },
      );
    }

    const body = (await req.json().catch(() => null)) as { answers?: unknown } | null;
    const result = validateBallot(body?.answers);
    if (!result.ok) {
      return NextResponse.json({ error: result.error } satisfies ApiError, { status: 400 });
    }

    // Санал нэг удаа: аль хэдийн илгээсэн бол өөрчлөхгүй (voterName unique → P2002)
    const saved = await prisma.superlativeBallot
      .create({ data: { voterName: name, answers: result.answers } })
      .catch((e: { code?: string }) => {
        if (e?.code === "P2002") return null;
        throw e;
      });
    if (!saved) {
      return NextResponse.json(
        { error: "Та саналаа аль хэдийн өгсөн байна. Өөрчлөх боломжгүй." } satisfies ApiError,
        { status: 409 },
      );
    }

    return NextResponse.json({ ok: true, submittedAt: saved.updatedAt });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}
