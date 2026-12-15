import prisma from "@/lib/prisma";
import { isAdminFromHeaders } from "@/lib/requireAuth";
import { SUPERLATIVE_CATEGORIES, canSeeVoteDetails, type BallotAnswer } from "@/lib/superlatives";
import { NextRequest, NextResponse } from "next/server";

type ApiError = { error: string };

/**
 * GET /api/admin/vote-details
 * Сурагч бүрийн илгээсэн санал (хэн хэнд, ямар шалтгаанаар).
 * Зөвхөн VOTE_DETAILS_VIEWER (zoloo) харна — бусад админ, багш ч харахгүй.
 */
export async function GET(req: NextRequest) {
  try {
    if (!isAdminFromHeaders(req) || !canSeeVoteDetails(req.headers.get("x-user-name"))) {
      return NextResponse.json({ error: "Хандах эрхгүй" } satisfies ApiError, { status: 403 });
    }

    const [ballots, users] = await Promise.all([
      prisma.superlativeBallot.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.user.findMany({ select: { name: true, fullName: true } }),
    ]);
    const fullNameOf = new Map(
      users.map((u) => [u.name.toLowerCase(), (u.fullName?.trim() || u.name).replace(/\s+/g, " ")]),
    );

    const voters = ballots.map((b) => {
      const answers = (b.answers ?? []) as BallotAnswer[];
      return {
        voterName: b.voterName,
        voterFullName: fullNameOf.get(b.voterName.toLowerCase()) ?? b.voterName,
        submittedAt: b.createdAt,
        answers: SUPERLATIVE_CATEGORIES.map((c) => ({
          categoryId: c.id,
          title: c.title,
          emoji: c.emoji,
          nominees: answers.find((a) => a.categoryId === c.id)?.nominees ?? [],
        })),
      };
    });

    return NextResponse.json({ voters });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" } satisfies ApiError, { status: 500 });
  }
}
