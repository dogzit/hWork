import prisma from "@/lib/prisma";
import {
  createAuthToken,
  hashPin,
  isValidPin,
  makePinSalt,
  normalizePin,
  setAuthTokenCookie,
} from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

type ApiError = { error: string };

class InviteError extends Error {}

async function findValidInvite(code: string) {
  if (!code) return null;
  const invite = await prisma.teacherInvite.findUnique({ where: { code } });
  if (!invite || invite.usedBy || invite.expiresAt.getTime() < Date.now()) return null;
  return invite;
}

/** GET /api/teacher/join?code=... — урилгын код хүчинтэй эсэх (public) */
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code")?.trim() ?? "";
    const invite = await findValidInvite(code);
    return NextResponse.json({ valid: !!invite });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}

/**
 * POST /api/teacher/join (public)
 * Body: { code, name, fullName, pin }
 * Урилгын кодоор TEACHER эрхтэй бүртгэл үүсгээд нэвтрүүлнэ. Код 1 удаа ашиглагдана.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const code = typeof body?.code === "string" ? body.code.trim() : "";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim().slice(0, 100) : "";
    const pin = body?.pin;

    if (!name || name.length > 40) {
      return NextResponse.json({ error: "Хэрэглэгчийн нэр шаардлагатай" } satisfies ApiError, {
        status: 400,
      });
    }
    if (name.toLowerCase() === "admin") {
      return NextResponse.json({ error: "Энэ нэрийг ашиглах боломжгүй" } satisfies ApiError, {
        status: 400,
      });
    }
    if (!fullName) {
      return NextResponse.json({ error: "Бүтэн нэр шаардлагатай" } satisfies ApiError, {
        status: 400,
      });
    }
    if (!isValidPin(pin)) {
      return NextResponse.json(
        { error: "PIN 4 эсвэл 6 оронтой байх ёстой" } satisfies ApiError,
        { status: 400 },
      );
    }

    const pinSalt = makePinSalt();
    const pinHash = hashPin(normalizePin(pin), pinSalt);

    const user = await prisma.$transaction(async (tx) => {
      // Кодыг атомаар "ашигласан" болгоно → 2 хүн зэрэг ашиглаж чадахгүй
      const claimed = await tx.teacherInvite.updateMany({
        where: { code, usedBy: null, expiresAt: { gt: new Date() } },
        data: { usedBy: name, usedAt: new Date() },
      });
      if (claimed.count !== 1) throw new InviteError();

      return tx.user.create({
        data: { name, fullName, pinSalt, pinHash, role: "TEACHER" },
      });
    });

    const token = await createAuthToken({ id: user.id, name: user.name, role: user.role });
    const res = NextResponse.json(
      { ok: true, name: user.name, role: user.role },
      { status: 201 },
    );
    setAuthTokenCookie(res, token);
    return res;
  } catch (e) {
    if (e instanceof InviteError) {
      return NextResponse.json(
        { error: "Урилгын код хүчингүй эсвэл ашиглагдсан байна" } satisfies ApiError,
        { status: 403 },
      );
    }
    if ((e as { code?: string } | undefined)?.code === "P2002") {
      return NextResponse.json({ error: "Энэ нэр бүртгэлтэй байна" } satisfies ApiError, {
        status: 409,
      });
    }
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}
