// 12-р ангийн "Хамгийн хамгийн" санал асуулгын категори, дүрэм, туслах функцууд.
// Client болон server хоёулаа ашиглана (prisma import хийхгүй).

export type SuperlativeCategory = { id: string; title: string; emoji: string };

export const SUPERLATIVE_CATEGORIES: SuperlativeCategory[] = [
  { id: "helpful", title: "Хамгийн тусч", emoji: "🤝" },
  { id: "friendly", title: "Хамгийн нөхөрсөг", emoji: "😊" },
  { id: "funny", title: "Хамгийн алиа хошин", emoji: "🤡" },
  { id: "fun", title: "Хамгийн хөгжилтэй", emoji: "🎉" },
  { id: "hardworking", title: "Хамгийн хөдөлмөрч ажилсаг", emoji: "💪" },
  { id: "honest", title: "Хамгийн шударга", emoji: "⚖️" },
  { id: "tidy", title: "Хамгийн цэвэрч нямбай", emoji: "🧼" },
  { id: "smart", title: "Хамгийн ухаалаг", emoji: "🧠" },
  { id: "cute", title: "Хамгийн хөөрхөн", emoji: "🥰" },
  { id: "sporty", title: "Хамгийн спортлог", emoji: "⚽" },
  { id: "talented", title: "Хамгийн авьяастай", emoji: "🎨" },
  { id: "studious", title: "Хамгийн сурлагатай", emoji: "📚" },
  { id: "humble", title: "Хамгийн даруухан", emoji: "🌱" },
  { id: "polite", title: "Хамгийн эелдэг", emoji: "🌸" },
  { id: "active", title: "Хамгийн идэвхтэй", emoji: "⚡" },
  { id: "sociable", title: "Хамгийн нийтэч", emoji: "🗣️" },
  { id: "stylish", title: "Хамгийн стильтэй", emoji: "😎" },
  { id: "brave", title: "Хамгийн зоригтой", emoji: "🦁" },
  { id: "creative", title: "Хамгийн бүтээлч", emoji: "💡" },
  { id: "initiative", title: "Хамгийн санаачлагатай", emoji: "🚀" },
  { id: "humane", title: "Хамгийн хүнлэг", emoji: "❤️" },
  { id: "patient", title: "Хамгийн тэвчээртэй", emoji: "🧘" },
  { id: "cultured", title: "Хамгийн соёлтой", emoji: "🎩" },
  { id: "tolerant", title: "Хамгийн хүлээцтэй", emoji: "🕊️" },
  { id: "charming", title: "Хамгийн хайр татам", emoji: "✨" },
  { id: "developer", title: "Шилдэг хөгжүүлэгч", emoji: "💻" },
  { id: "it", title: "Шилдэг IT-ч", emoji: "🖥️" },
  { id: "best-student", title: "Манай ангийн хамгийн шилдэг сурагч", emoji: "🏆" },
];

export const MIN_NOMINEES = 2;
export const MAX_NOMINEES = 3;
export const MAX_NAME_LEN = 80;
export const MAX_REASON_LEN = 300;

export type Nominee = { fullName: string; reason: string };
export type BallotAnswer = { categoryId: string; nominees: Nominee[] };

/** Нэрийг харьцуулахад зориулж жигдлэнэ: хоосон зай, том жижиг үсэг, цэг. */
export function normalizeName(name: string) {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\s*\.\s*/g, ".")
    .toLowerCase();
}

export function cleanText(v: unknown, max: number) {
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

/**
 * Санал бүрэн эсэхийг шалгана. Алдаа байвал Монгол хэлээр мессеж буцаана.
 * Бүх категорид 1-3 нэр дэвшигч, нэр бүрт бүтэн нэр + шалтгаан шаардлагатай.
 */
export function validateBallot(
  raw: unknown,
): { ok: true; answers: BallotAnswer[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) return { ok: false, error: "Буруу өгөгдөл" };

  const byId = new Map<string, unknown>();
  for (const a of raw) {
    if (a && typeof a === "object" && typeof (a as { categoryId?: unknown }).categoryId === "string") {
      byId.set((a as { categoryId: string }).categoryId, (a as { nominees?: unknown }).nominees);
    }
  }

  const answers: BallotAnswer[] = [];
  for (const cat of SUPERLATIVE_CATEGORIES) {
    const list = byId.get(cat.id);
    const nominees: Nominee[] = (Array.isArray(list) ? list : [])
      .map((n) => ({
        fullName: cleanText((n as Nominee | null)?.fullName, MAX_NAME_LEN),
        reason: cleanText((n as Nominee | null)?.reason, MAX_REASON_LEN),
      }))
      .filter((n) => n.fullName || n.reason);

    if (nominees.length < MIN_NOMINEES) {
      return { ok: false, error: `"${cat.title}": дор хаяж ${MIN_NOMINEES} хүн бичнэ үү` };
    }
    if (nominees.length > MAX_NOMINEES) {
      return { ok: false, error: `"${cat.title}": хамгийн ихдээ ${MAX_NOMINEES} хүн` };
    }
    const seen = new Set<string>();
    for (const n of nominees) {
      if (n.fullName.length < 2) {
        return { ok: false, error: `"${cat.title}": бүтэн нэрийг бичнэ үү` };
      }
      if (n.reason.length < 2) {
        return { ok: false, error: `"${cat.title}": ${n.fullName}-г сонгосон шалтгаанаа бичнэ үү` };
      }
      const key = normalizeName(n.fullName);
      if (seen.has(key)) {
        return { ok: false, error: `"${cat.title}": нэг хүнийг 2 удаа бичсэн байна` };
      }
      seen.add(key);
    }
    answers.push({ categoryId: cat.id, nominees });
  }
  return { ok: true, answers };
}

/**
 * Хэн хэнд санал өгснийг (нууц биш дэлгэрэнгүй) харах эрхтэй ганц хэрэглэгч.
 * Server талд x-user-name (JWT)-ээр шалгана; client тал зөвхөн холбоос харуулахад ашиглана.
 */
export const VOTE_DETAILS_VIEWER = "zoloo";

export function canSeeVoteDetails(userName: string | null | undefined) {
  return (userName ?? "").toLowerCase() === VOTE_DETAILS_VIEWER;
}
