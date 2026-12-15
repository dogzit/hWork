import { getTeacher } from "@/lib/teacherAuth";
import { NextResponse } from "next/server";

/** GET /api/teacher/me — нэвтэрсэн багшийн мэдээлэл */
export async function GET() {
  const t = await getTeacher();
  if (!t) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({ authenticated: true, name: t.name, email: t.email });
}
