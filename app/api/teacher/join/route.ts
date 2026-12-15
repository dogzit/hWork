import prisma from "@/lib/prisma";
import {
  MIN_PASSWORD_LEN,
  createTeacherToken,
  hashPassword,
  isValidEmail,
  normalizeEmail,
  setTeacherCookie,
} from "@/lib/teacherAuth";
import { NextRequest, NextResponse } from "next/server";

type ApiError = { error: string };

class InviteError extends Error {}

/** GET /api/teacher/join?code=... — урилгын код хүчинтэй эсэх (public) */
export async function GET(req: NextRequest) {
  try {
    const code = req.nextUrl.searchParams.get("code")?.trim() ?? "";
    const invite = code ? await prisma.teacherInvite.findUnique({ where: { code } }) : null;
    const valid = !!invite && !invite.usedBy && invite.expiresAt.getTime() > Date.now();
    return NextResponse.json({ valid });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}

/**
 * POST /api/teacher/join (public)
 * Body: { code, email, fullName, password }
 * Урилгын кодоор багшийн бүртгэл үүсгээд нэвтрүүлнэ. Код 1 удаа ашиглагдана.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const code = typeof body?.code === "string" ? body.code.trim() : "";
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim().slice(0, 100) : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!isValidEmail(body?.email)) {
      return NextResponse.json({ error: "Зөв email оруулна уу" } satisfies ApiError, { status: 400 });
    }
    if (!fullName) {
      return NextResponse.json({ error: "Бүтэн нэрээ оруулна уу" } satisfies ApiError, { status: 400 });
    }
    if (password.length < MIN_PASSWORD_LEN || password.length > 200) {
      return NextResponse.json(
        { error: `Нууц үг дор хаяж ${MIN_PASSWORD_LEN} тэмдэгт` } satisfies ApiError,
        { status: 400 },
      );
    }
    const email = normalizeEmail(body!.email as string);
    const { salt, hash } = hashPassword(password);

    const teacher = await prisma.$transaction(async (tx) => {
      // Кодыг атомаар "ашигласан" болгоно → 2 хүн зэрэг ашиглаж чадахгүй
      const claimed = await tx.teacherInvite.updateMany({
        where: { code, usedBy: null, expiresAt: { gt: new Date() } },
        data: { usedBy: email, usedAt: new Date() },
      });
      if (claimed.count !== 1) throw new InviteError();
      return tx.teacher.create({
        data: { email, fullName, passwordHash: hash, passwordSalt: salt },
      });
    });

    const res = NextResponse.json({ ok: true, name: teacher.fullName }, { status: 201 });
    setTeacherCookie(res, await createTeacherToken(teacher));
    return res;
  } catch (e) {
    if (e instanceof InviteError) {
      return NextResponse.json(
        { error: "Урилгын код хүчингүй эсвэл ашиглагдсан байна" } satisfies ApiError,
        { status: 403 },
      );
    }
    if ((e as { code?: string } | undefined)?.code === "P2002") {
      return NextResponse.json({ error: "Энэ email бүртгэлтэй байна" } satisfies ApiError, {
        status: 409,
      });
    }
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}
