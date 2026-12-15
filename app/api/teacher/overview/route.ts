import prisma from "@/lib/prisma";
import { getTeacher } from "@/lib/teacherAuth";
import { NextResponse } from "next/server";

type ApiError = { error: string };

/**
 * GET /api/teacher/overview
 * Багшийн dashboard: админ хэсгээс багшид хэрэгтэйг нь зөвхөн уншихаар —
 * сурагчид + даалгавар хийсэн тоо, сүүлийн даалгавар, хичээлийн хуваарь.
 */
export async function GET() {
  try {
    if (!(await getTeacher())) {
      return NextResponse.json({ error: "Зөвхөн багш харна" } satisfies ApiError, { status: 403 });
    }

    const [users, hworkCount, checks, recentHworks, timetable, ballots] = await Promise.all([
      prisma.user.findMany({
        where: { name: { not: "admin" }, role: { not: "TEACHER" }, hidden: false },
        select: { name: true, fullName: true, avatar: true, createdAt: true },
      }),
      prisma.hwork.count(),
      prisma.hworkCheck.groupBy({ by: ["userName"], _count: { _all: true } }),
      prisma.hwork.findMany({
        select: { id: true, title: true, subject: true, date: true, _count: { select: { checks: true } } },
        orderBy: { date: "desc" },
        take: 8,
      }),
      prisma.timetable.findMany({
        select: { day: true, lessonNumber: true, subject: true },
        orderBy: [{ day: "asc" }, { lessonNumber: "asc" }],
      }),
      prisma.superlativeBallot.count(),
    ]);

    const checkMap = new Map(checks.map((c) => [c.userName, c._count._all]));
    const students = users
      .map((u) => ({
        name: u.name,
        fullName: (u.fullName?.trim() || u.name).replace(/\s+/g, " "),
        avatar: u.avatar,
        completed: checkMap.get(u.name) ?? 0,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "mn"));

    return NextResponse.json({
      cards: { students: students.length, hworks: hworkCount, ballots },
      students,
      recentHworks: recentHworks.map((h) => ({
        id: h.id,
        title: h.title,
        subject: h.subject,
        date: h.date,
        done: h._count.checks,
      })),
      timetable,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}
