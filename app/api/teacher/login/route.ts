import prisma from "@/lib/prisma";
import {
  createTeacherToken,
  isValidEmail,
  normalizeEmail,
  setTeacherCookie,
  verifyPassword,
} from "@/lib/teacherAuth";
import { NextRequest, NextResponse } from "next/server";

type ApiError = { error: string };

/** POST /api/teacher/login — Body: { email, password } (public) */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const password = typeof body?.password === "string" ? body.password : "";
    if (!isValidEmail(body?.email) || !password) {
      return NextResponse.json({ error: "Email, нууц үгээ оруулна уу" } satisfies ApiError, {
        status: 400,
      });
    }

    const teacher = await prisma.teacher.findUnique({
      where: { email: normalizeEmail(body.email as string) },
    });
    // Аль талбар буруу болохыг ил гаргахгүй
    if (!teacher || !verifyPassword(password, teacher.passwordSalt, teacher.passwordHash)) {
      return NextResponse.json({ error: "Email эсвэл нууц үг буруу" } satisfies ApiError, {
        status: 401,
      });
    }

    const res = NextResponse.json({ ok: true, name: teacher.fullName });
    setTeacherCookie(res, await createTeacherToken(teacher));
    return res;
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}
