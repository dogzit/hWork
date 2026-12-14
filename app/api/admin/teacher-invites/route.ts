import prisma from "@/lib/prisma";
import { isAdminFromHeaders } from "@/lib/requireAuth";
import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";

type ApiError = { error: string };

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 хоног

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" } satisfies ApiError, { status: 401 });
}

/** GET /api/admin/teacher-invites — урилгууд + бүртгэлтэй багш нар */
export async function GET(req: NextRequest) {
  if (!isAdminFromHeaders(req)) return unauthorized();
  try {
    const [invites, teachers] = await Promise.all([
      prisma.teacherInvite.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.user.findMany({
        where: { role: "TEACHER" },
        select: { name: true, fullName: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    return NextResponse.json({ invites, teachers });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}

/** POST /api/admin/teacher-invites — шинэ урилгын код үүсгэнэ (7 хоног хүчинтэй, 1 удаа) */
export async function POST(req: NextRequest) {
  if (!isAdminFromHeaders(req)) return unauthorized();
  try {
    const invite = await prisma.teacherInvite.create({
      data: {
        code: randomBytes(9).toString("base64url"),
        createdBy: req.headers.get("x-user-name") ?? "admin",
        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
      },
    });
    return NextResponse.json(invite, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}

/** DELETE /api/admin/teacher-invites?id=... — ашиглагдаагүй урилгыг цуцална */
export async function DELETE(req: NextRequest) {
  if (!isAdminFromHeaders(req)) return unauthorized();
  try {
    const id = req.nextUrl.searchParams.get("id") ?? "";
    const { count } = await prisma.teacherInvite.deleteMany({
      where: { id, usedBy: null },
    });
    if (count === 0) {
      return NextResponse.json({ error: "Олдсонгүй эсвэл ашиглагдсан" } satisfies ApiError, {
        status: 404,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}
