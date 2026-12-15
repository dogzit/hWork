import { clearTeacherCookie } from "@/lib/teacherAuth";
import { NextResponse } from "next/server";

/** POST /api/teacher/logout */
export async function POST() {
  const res = NextResponse.json({ ok: true });
  clearTeacherCookie(res);
  return res;
}
