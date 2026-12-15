// Багшийн тусдаа нэвтрэлт: email + нууц үг, `teacher_jwt` cookie.
// Сурагчийн `auth_jwt`-ээс бүрэн тусдаа тул багш сурагчийн хуудсуудад орохгүй,
// сурагч багшийн хэсэгт орохгүй.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";

export const TEACHER_COOKIE_NAME = "teacher_jwt";
const MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 хоног

export const MIN_PASSWORD_LEN = 8;

export function isValidEmail(v: unknown): v is string {
  return typeof v === "string" && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export function normalizeEmail(v: string) {
  return v.trim().toLowerCase();
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, hash: string) {
  const a = scryptSync(password, salt, 64);
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

function getSecret() {
  // middleware.ts-тэй ижил secret (JWT_SECRET эсвэл DATABASE_URL-ийн hash)
  const secret =
    process.env.JWT_SECRET ??
    createHash("sha256")
      .update(process.env.DATABASE_URL ?? "dev")
      .digest("hex");
  return new TextEncoder().encode(secret);
}

export async function createTeacherToken(t: { id: string; email: string; fullName: string }) {
  return new SignJWT({ typ: "teacher", email: t.email, name: t.fullName })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(t.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SEC}s`)
    .sign(getSecret());
}

export function setTeacherCookie(res: NextResponse, token: string) {
  res.cookies.set(TEACHER_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SEC,
  });
}

export function clearTeacherCookie(res: NextResponse) {
  res.cookies.set(TEACHER_COOKIE_NAME, "", { maxAge: 0, path: "/" });
}

export type TeacherSession = { id: string; email: string; name: string };

/** Route handler дотор багшийг cookie-оос шалгана. Нэвтрээгүй бол null. */
export async function getTeacher(): Promise<TeacherSession | null> {
  try {
    const token = (await cookies()).get(TEACHER_COOKIE_NAME)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, getSecret());
    if (payload.typ !== "teacher" || !payload.sub) return null;
    return {
      id: payload.sub,
      email: String(payload.email ?? ""),
      name: String(payload.name ?? ""),
    };
  } catch {
    return null;
  }
}
