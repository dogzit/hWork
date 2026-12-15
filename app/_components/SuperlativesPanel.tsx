"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Award,
  Check,
  ChevronDown,
  GraduationCap,
  Loader2,
  Plus,
  Send,
  Trash2,
  ArrowRight,
} from "lucide-react";
import {
  MAX_NAME_LEN,
  MAX_NOMINEES,
  MAX_REASON_LEN,
  SUPERLATIVE_CATEGORIES,
  normalizeName,
  validateBallot,
  type BallotAnswer,
  type Nominee,
} from "@/lib/superlatives";

type Draft = Record<string, Nominee[]>;

const DRAFT_KEY_PREFIX = "superlatives_draft_";

function emptyDraft(): Draft {
  return Object.fromEntries(
    SUPERLATIVE_CATEGORIES.map((c) => [c.id, [{ fullName: "", reason: "" }]]),
  );
}

function fromAnswers(answers: BallotAnswer[]): Draft {
  const d = emptyDraft();
  for (const a of answers) {
    if (d[a.categoryId] && a.nominees?.length) d[a.categoryId] = a.nominees.slice(0, MAX_NOMINEES);
  }
  return d;
}

function toAnswers(d: Draft): BallotAnswer[] {
  return SUPERLATIVE_CATEGORIES.map((c) => ({ categoryId: c.id, nominees: d[c.id] ?? [] }));
}

/** Категори бүрэн бөглөгдсөн эсэх: 1+ хүн, бичсэн мөр бүрт нэр + шалтгаан, давхардалгүй */
function isCategoryComplete(list: Nominee[]) {
  const filled = list.filter((n) => n.fullName.trim() || n.reason.trim());
  if (filled.length === 0) return false;
  const keys = new Set<string>();
  for (const n of filled) {
    if (n.fullName.trim().length < 2 || n.reason.trim().length < 2) return false;
    const k = normalizeName(n.fullName);
    if (keys.has(k)) return false;
    keys.add(k);
  }
  return true;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

export default function SuperlativesPanel() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [isTeacher, setIsTeacher] = useState(false);
  const [students, setStudents] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [open, setOpen] = useState<string | null>(SUPERLATIVE_CATEGORIES[0].id);
  const [submitting, setSubmitting] = useState(false);
  const draftKey = useRef("");
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    draftKey.current = DRAFT_KEY_PREFIX + (localStorage.getItem("name") ?? "");
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/superlatives");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (cancelled) return;
        setIsTeacher(!!data.isTeacher);
        setStudents(Array.isArray(data.students) ? data.students : []);
        setSubmittedAt(data.submittedAt ?? null);

        // Хадгалагдсан ноорог серверийн хувилбараас шинэ бол түүнийг сэргээнэ
        let local: { draft: Draft; savedAt: number } | null = null;
        try {
          const raw = localStorage.getItem(draftKey.current);
          if (raw) local = JSON.parse(raw);
        } catch {}
        const serverTime = data.submittedAt ? new Date(data.submittedAt).getTime() : 0;
        if (local?.draft && local.savedAt > serverTime) {
          setDraft({ ...emptyDraft(), ...local.draft });
          setDirty(true);
        } else if (Array.isArray(data.answers)) {
          setDraft(fromAnswers(data.answers));
        }
      } catch {
        if (!cancelled) toast.error("Санал асуулгыг ачаалахад алдаа гарлаа");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Ноорог автоматаар хадгална (хуудас хаагдсан ч алга болохгүй)
  useEffect(() => {
    if (!dirty || !draftKey.current) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey.current, JSON.stringify({ draft, savedAt: Date.now() }));
      } catch {}
    }, 400);
    return () => clearTimeout(t);
  }, [draft, dirty]);

  const studentKeys = useMemo(() => new Set(students.map(normalizeName)), [students]);

  const completeCount = useMemo(
    () => SUPERLATIVE_CATEGORIES.filter((c) => isCategoryComplete(draft[c.id] ?? [])).length,
    [draft],
  );
  const total = SUPERLATIVE_CATEGORIES.length;
  const allDone = completeCount === total;

  const update = useCallback((catId: string, fn: (list: Nominee[]) => Nominee[]) => {
    setDraft((prev) => ({ ...prev, [catId]: fn(prev[catId] ?? []) }));
    setDirty(true);
  }, []);

  const focusCategory = (catId: string) => {
    setOpen(catId);
    setTimeout(() => {
      cardRefs.current[catId]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 50);
  };

  const submit = async () => {
    const firstIncomplete = SUPERLATIVE_CATEGORIES.find(
      (c) => !isCategoryComplete(draft[c.id] ?? []),
    );
    const check = validateBallot(toAnswers(draft));
    if (!check.ok || firstIncomplete) {
      toast.error(check.ok ? "Бүх категорийг бөглөнө үү" : check.error);
      if (firstIncomplete) focusCategory(firstIncomplete.id);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/superlatives", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answers: check.answers }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? "Алдаа гарлаа");
      setSubmittedAt(data.submittedAt);
      setDirty(false);
      try {
        localStorage.removeItem(draftKey.current);
      } catch {}
      toast.success(submittedAt ? "Санал шинэчлэгдлээ ✨" : "Санал амжилттай илгээгдлээ 🎉");
      setOpen(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Алдаа гарлаа");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl border border-border-subtle bg-surface-elevated p-6 flex items-center justify-center">
        <Loader2 size={20} className="animate-spin text-on-surface-muted" />
      </div>
    );
  }

  if (isTeacher) {
    return (
      <button
        onClick={() => router.push("/teacher")}
        className="w-full group relative overflow-hidden rounded-3xl border border-amber-500/20 bg-amber-500/[0.05] p-5 text-left flex items-center gap-4 hover:border-amber-500/40 active:scale-[0.98] transition-all"
      >
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
          <GraduationCap size={22} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-black">Багшийн хэсэг</p>
          <p className="text-xs text-on-surface-muted">&quot;Хамгийн хамгийн&quot; санал асуулгын нэгтгэл</p>
        </div>
        <ArrowRight size={16} className="text-on-surface-muted" />
      </button>
    );
  }

  return (
    <section>
      {/* Header */}
      <div className="relative overflow-hidden rounded-3xl border border-border-subtle bg-surface-elevated backdrop-blur-xl p-5 mb-3">
        <div className="absolute -top-16 -right-16 w-40 h-40 bg-gradient-to-br from-amber-400 to-pink-500 rounded-full blur-[80px] opacity-20" />
        <div className="relative flex items-start gap-3">
          <div className="w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br from-amber-400 to-pink-500 flex items-center justify-center shadow-lg shadow-pink-500/20">
            <Award size={20} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-black text-base leading-tight">12-р ангийн &quot;Хамгийн хамгийн&quot;</h2>
            <p className="text-xs text-on-surface-muted mt-1 leading-relaxed">
              Категори бүрт 1-{MAX_NOMINEES} ангийнхныхаа бүтэн нэрийг бичээд, яагаад сонгосноо бичээрэй.
              Таны саналыг зөвхөн багш нэгтгэж харна.
            </p>
          </div>
        </div>

        <div className="relative mt-4">
          <div className="flex items-center justify-between text-[11px] font-bold mb-1.5">
            <span className="text-on-surface-muted">
              {completeCount}/{total} бөглөсөн
            </span>
            {submittedAt && !dirty ? (
              <span className="text-emerald-400 flex items-center gap-1">
                <Check size={12} /> Илгээсэн • {formatDate(submittedAt)}
              </span>
            ) : submittedAt && dirty ? (
              <span className="text-amber-400">Өөрчлөлт илгээгээгүй</span>
            ) : (
              <span className="text-on-surface-muted">Илгээгээгүй</span>
            )}
          </div>
          <div className="h-1.5 rounded-full bg-border-subtle overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-pink-500 transition-all duration-500"
              style={{ width: `${(completeCount / total) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <datalist id="superlative-students">
        {students.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      {/* Categories */}
      <div className="space-y-2">
        {SUPERLATIVE_CATEGORIES.map((cat, idx) => {
          const list = draft[cat.id] ?? [];
          const done = isCategoryComplete(list);
          const isOpen = open === cat.id;
          const filled = list.filter((n) => n.fullName.trim()).length;
          return (
            <div
              key={cat.id}
              ref={(el) => {
                cardRefs.current[cat.id] = el;
              }}
              className={`rounded-2xl border transition-colors ${
                isOpen
                  ? "border-pink-500/40 bg-surface-elevated"
                  : done
                    ? "border-emerald-500/20 bg-emerald-500/[0.03]"
                    : "border-border-subtle bg-surface-elevated"
              }`}
            >
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : cat.id)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left"
                aria-expanded={isOpen}
              >
                <span className="text-xl w-7 text-center shrink-0">{cat.emoji}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] text-on-surface-muted font-bold">{idx + 1}</p>
                  <p className="font-bold text-sm leading-tight">{cat.title}</p>
                </div>
                {done ? (
                  <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <Check size={14} />
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-on-surface-muted shrink-0">
                    {filled}/{MAX_NOMINEES}
                  </span>
                )}
                <ChevronDown
                  size={16}
                  className={`text-on-surface-muted shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
              </button>

              {isOpen && (
                <div className="px-4 pb-4 space-y-3">
                  {list.map((n, i) => {
                    const unknown =
                      n.fullName.trim().length >= 2 && !studentKeys.has(normalizeName(n.fullName));
                    return (
                      <div
                        key={i}
                        className="rounded-xl border border-border-subtle bg-surface-alt/60 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-muted">
                            {i + 1}-р хүн
                          </span>
                          {list.length > 1 && (
                            <button
                              type="button"
                              onClick={() => update(cat.id, (l) => l.filter((_, j) => j !== i))}
                              className="p-1.5 rounded-lg text-on-surface-muted hover:text-red-400 hover:bg-red-500/10 transition-colors"
                              aria-label="Хасах"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                        <input
                          list="superlative-students"
                          value={n.fullName}
                          maxLength={MAX_NAME_LEN}
                          onChange={(e) =>
                            update(cat.id, (l) =>
                              l.map((x, j) => (j === i ? { ...x, fullName: e.target.value } : x)),
                            )
                          }
                          placeholder="Бүтэн нэр (сонгох эсвэл бичих)"
                          autoComplete="off"
                          className="w-full rounded-xl bg-surface-elevated border border-border px-3 py-2.5 text-sm outline-none focus:border-pink-500/50 transition-colors"
                        />
                        {unknown && (
                          <p className="text-[10px] text-amber-400">
                            Жагсаалтад алга. Бүтэн нэрийг зөв бичсэн эсэхээ шалгаарай.
                          </p>
                        )}
                        <textarea
                          value={n.reason}
                          maxLength={MAX_REASON_LEN}
                          rows={2}
                          onChange={(e) =>
                            update(cat.id, (l) =>
                              l.map((x, j) => (j === i ? { ...x, reason: e.target.value } : x)),
                            )
                          }
                          placeholder="Яагаад энэ хүнийг сонгосон бэ?"
                          className="w-full rounded-xl bg-surface-elevated border border-border px-3 py-2.5 text-sm outline-none focus:border-pink-500/50 transition-colors resize-none"
                        />
                      </div>
                    );
                  })}

                  <div className="flex items-center gap-2">
                    {list.length < MAX_NOMINEES && (
                      <button
                        type="button"
                        onClick={() => update(cat.id, (l) => [...l, { fullName: "", reason: "" }])}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border py-2.5 text-xs font-bold text-on-surface-muted hover:text-on-surface hover:border-on-surface-muted transition-colors"
                      >
                        <Plus size={14} /> Хүн нэмэх ({list.length}/{MAX_NOMINEES})
                      </button>
                    )}
                    {idx < total - 1 && (
                      <button
                        type="button"
                        onClick={() => focusCategory(SUPERLATIVE_CATEGORIES[idx + 1].id)}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-card-hover border border-border-subtle py-2.5 text-xs font-bold hover:border-border transition-colors"
                      >
                        Дараах <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Submit */}
      <div className="sticky bottom-[calc(4.25rem_+_env(safe-area-inset-bottom))] lg:bottom-4 mt-4 z-10">
        <button
          type="button"
          onClick={submit}
          disabled={submitting || (!!submittedAt && !dirty)}
          className={`w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 font-black text-sm shadow-xl transition-all active:scale-[0.98]
            ${
              allDone
                ? "bg-gradient-to-r from-amber-400 to-pink-500 text-white shadow-pink-500/20"
                : "bg-zinc-800 text-zinc-300 border border-white/[0.08]"
            }
            disabled:opacity-60 disabled:active:scale-100`}
        >
          {submitting ? (
            <Loader2 size={16} className="animate-spin" />
          ) : submittedAt && !dirty ? (
            <>
              <Check size={16} /> Санал илгээгдсэн
            </>
          ) : (
            <>
              <Send size={16} />
              {submittedAt ? "Шинэчилж илгээх" : "Санал илгээх"} ({completeCount}/{total})
            </>
          )}
        </button>
      </div>
    </section>
  );
}
