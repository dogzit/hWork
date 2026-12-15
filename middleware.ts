import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const JWT_COOKIE_NAME = "auth_jwt";

/**
 * Web Crypto API ашиглан SHA-256 hash үүсгэх функц.
 * Энэ нь Edge Runtime дээр алдаагүй ажиллана.
 */
async function generateHash(message: string) {
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return hashHex;
}

async function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    // Хэрэв JWT_SECRET байхгүй бол DATABASE_URL-аас hash үүсгэж ашиглана
    return await generateHash(process.env.DATABASE_URL ?? "dev");
  }
  return secret;
}

async function verifyToken(token: string) {
  try {
    const secret = await getJwtSecret();
    const enc = new TextEncoder();
    // jose сан нь Edge Runtime дээр ажиллахад зориулагдсан тул зүгээр
    const { payload } = await jwtVerify(token, enc.encode(secret));
    return payload;
  } catch (error) {
    return null;
  }
}

const PUBLIC_API = [
  "/api/auth/login",
  "/api/auth/signup",
  "/api/auth/logout",
  "/api/auth/forgot-pin",
  "/api/auth/me",
  "/api/qr/",
];
const PUBLIC_PAGES = ["/auth/login", "/auth/signup"];

// Багшийн хэсэг сурагчийнхаас тусдаа cookie (teacher_jwt) ашиглана
const TEACHER_COOKIE_NAME = "teacher_jwt";
const TEACHER_PUBLIC_API = ["/api/teacher/login", "/api/teacher/logout", "/api/teacher/join"];
const TEACHER_PUBLIC_PAGES = ["/teacher/login", "/teacher/join"];

async function isTeacher(req: NextRequest) {
  const token = req.cookies.get(TEACHER_COOKIE_NAME)?.value;
  if (!token) return false;
  const payload = await verifyToken(token);
  return payload?.typ === "teacher";
}
const PUBLIC_PAGE_PREFIXES = ["/bus/ticket/"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // --- Багшийн хэсэг: сурагчийн auth-аас үл хамаарна ---
  if (pathname.startsWith("/api/teacher/")) {
    if (TEACHER_PUBLIC_API.includes(pathname) || (await isTeacher(req))) {
      return NextResponse.next();
    }
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (pathname === "/teacher" || pathname.startsWith("/teacher/")) {
    if (TEACHER_PUBLIC_PAGES.includes(pathname) || (await isTeacher(req))) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL("/teacher/login", req.url));
  }

  if (PUBLIC_API.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    const token = req.cookies.get(JWT_COOKIE_NAME)?.value;
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const payload = await verifyToken(token);
    // Багшийн token-ыг сурагчийн cookie болгон ашиглахыг хориглоно
    if (!payload || payload.typ === "teacher") {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    const res = NextResponse.next();
    res.headers.set("x-user-id", String(payload.sub ?? ""));
    res.headers.set(
      "x-user-name",
      String((payload as Record<string, unknown>).name ?? ""),
    );
    res.headers.set(
      "x-user-role",
      String((payload as Record<string, unknown>).role ?? "USER"),
    );
    return res;
  }

  if (PUBLIC_PAGE_PREFIXES.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  if (!PUBLIC_PAGES.includes(pathname)) {
    const token = req.cookies.get(JWT_COOKIE_NAME)?.value;
    if (!token) {
      const loginUrl = new URL("/auth/login", req.url);
      return NextResponse.redirect(loginUrl);
    }

    const payload = await verifyToken(token);
    // Багшийн token-ыг сурагчийн cookie болгон ашиглахыг хориглоно
    if (!payload || payload.typ === "teacher") {
      const loginUrl = new URL("/auth/login", req.url);
      const res = NextResponse.redirect(loginUrl);
      res.cookies.set(JWT_COOKIE_NAME, "", { maxAge: 0, path: "/" });
      return res;
    }

    const userName = String((payload as Record<string, unknown>).name ?? "");
    const role = String(
      (payload as Record<string, unknown>).role ?? "USER",
    );
    if (
      pathname.startsWith("/admin") &&
      role !== "ADMIN" &&
      userName.toLowerCase() !== "admin"
    ) {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
