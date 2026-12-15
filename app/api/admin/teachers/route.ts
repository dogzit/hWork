import prisma from "@/lib/prisma";
import { isAdminFromHeaders } from "@/lib/requireAuth";
import {
  MIN_PASSWORD_LEN,
  hashPassword,
  isValidEmail,
  normalizeEmail,
} from "@/lib/teacherAuth";
import { NextRequest, NextResponse } from "next/server";

type ApiError = { error: string };

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" } satisfies ApiError, { status: 401 });
}

/**
 * POST /api/admin/teachers — Body: { email, fullName, password }
 * Админ багшийн бүртгэлийг шууд үүсгэнэ (урилгын холбоосгүйгээр).
 */
export async function POST(req: NextRequest) {
  if (!isAdminFromHeaders(req)) return unauthorized();
  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const fullName = typeof body?.fullName === "string" ? body.fullName.trim().slice(0, 100) : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!isValidEmail(body?.email)) {
      return NextResponse.json({ error: "Зөв email оруулна уу" } satisfies ApiError, { status: 400 });
    }
    if (!fullName) {
      return NextResponse.json({ error: "Бүтэн нэр шаардлагатай" } satisfies ApiError, { status: 400 });
    }
    if (password.length < MIN_PASSWORD_LEN || password.length > 200) {
      return NextResponse.json(
        { error: `Нууц үг дор хаяж ${MIN_PASSWORD_LEN} тэмдэгт` } satisfies ApiError,
        { status: 400 },
      );
    }
    const { salt, hash } = hashPassword(password);
    const teacher = await prisma.teacher.create({
      data: {
        email: normalizeEmail(body!.email as string),
        fullName,
        passwordHash: hash,
        passwordSalt: salt,
      },
      select: { id: true, email: true, fullName: true, createdAt: true },
    });
    return NextResponse.json(teacher, { status: 201 });
  } catch (e) {
    if ((e as { code?: string } | undefined)?.code === "P2002") {
      return NextResponse.json({ error: "Энэ email бүртгэлтэй байна" } satisfies ApiError, {
        status: 409,
      });
    }
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}

/** DELETE /api/admin/teachers?id=... — багшийн бүртгэлийг хасна (сурагчийн өгөгдөлд нөлөөлөхгүй) */
export async function DELETE(req: NextRequest) {
  if (!isAdminFromHeaders(req)) return unauthorized();
  try {
    const id = req.nextUrl.searchParams.get("id") ?? "";
    const { count } = await prisma.teacher.deleteMany({ where: { id } });
    if (count === 0) {
      return NextResponse.json({ error: "Олдсонгүй" } satisfies ApiError, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}
