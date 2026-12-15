import prisma from "@/lib/prisma";
import {
  SUPERLATIVE_CATEGORIES,
  normalizeName,
  type BallotAnswer,
} from "@/lib/superlatives";
import { NextRequest, NextResponse } from "next/server";

type ApiError = { error: string };

type Row = { name: string; votes: number; reasons: string[] };

/**
 * GET /api/teacher/superlatives
 * Зөвхөн багш: категори бүрээр нэгтгэсэн дүн, шалтгаанууд, хэн санал өгсөн/өгөөгүй.
 * Хэн хэнд санал өгснийг харуулахгүй (нууцлал).
 */
export async function GET(req: NextRequest) {
  try {
    if (req.headers.get("x-user-role") !== "TEACHER") {
      return NextResponse.json({ error: "Зөвхөн багш харна" } satisfies ApiError, {
        status: 403,
      });
    }

    const [ballots, users] = await Promise.all([
      prisma.superlativeBallot.findMany({ orderBy: { updatedAt: "asc" } }),
      prisma.user.findMany({
        where: { name: { not: "admin" }, role: { not: "TEACHER" }, hidden: false },
        select: { name: true, fullName: true },
      }),
    ]);

    // Бичсэн нэрийг бүртгэлтэй сурагчийн бүтэн нэртэй тааруулна
    // (username эсвэл бүтэн нэрээр бичсэн байж болно).
    const canonical = new Map<string, string>();
    for (const u of users) {
      const display = (u.fullName?.trim() || u.name).replace(/\s+/g, " ");
      canonical.set(normalizeName(display), display);
      canonical.set(normalizeName(u.name), display);
    }

    const results = SUPERLATIVE_CATEGORIES.map((cat) => {
      const rows = new Map<string, Row>();
      for (const b of ballots) {
        const answers = (b.answers ?? []) as BallotAnswer[];
        const ans = answers.find((a) => a.categoryId === cat.id);
        // Нэг сурагч нэг хүнийг (username, бүтэн нэрээр г.м) 2 бичсэн бол 1 санал гэж тооцно
        const countedInBallot = new Set<string>();
        for (const n of ans?.nominees ?? []) {
          const key = normalizeName(n.fullName);
          const name = canonical.get(key) ?? n.fullName;
          const rowKey = normalizeName(name);
          const row = rows.get(rowKey) ?? { name, votes: 0, reasons: [] };
          if (!countedInBallot.has(rowKey)) row.votes += 1;
          countedInBallot.add(rowKey);
          if (n.reason) row.reasons.push(n.reason);
          rows.set(rowKey, row);
        }
      }
      return {
        ...cat,
        nominees: [...rows.values()].sort(
          (a, b) => b.votes - a.votes || a.name.localeCompare(b.name, "mn"),
        ),
      };
    });

    const votedSet = new Set(ballots.map((b) => b.voterName.toLowerCase()));
    const participation = users
      .map((u) => ({
        name: (u.fullName?.trim() || u.name).replace(/\s+/g, " "),
        voted: votedSet.has(u.name.toLowerCase()),
      }))
      .sort((a, b) => Number(a.voted) - Number(b.voted) || a.name.localeCompare(b.name, "mn"));

    return NextResponse.json({
      totalBallots: ballots.length,
      totalStudents: users.length,
      lastUpdated: ballots.at(-1)?.updatedAt ?? null,
      results,
      participation,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}
