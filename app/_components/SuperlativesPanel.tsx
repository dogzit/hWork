"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  ClipboardCheck,
  Loader2,
  Pencil,
  Eye,
  Plus,
  Send,
  X,
} from "lucide-react";
import {
  MAX_NAME_LEN,
  MAX_NOMINEES,
  MAX_REASON_LEN,
  MIN_NOMINEES,
  SUPERLATIVE_CATEGORIES,
  normalizeName,
  validateBallot,
  type BallotAnswer,
  type Nominee,
} from "@/lib/superlatives";

type Draft = Record<string, Nominee[]>;
type View = "step" | "review" | "done";

const DRAFT_KEY_PREFIX = "superlatives_draft_";
const CATS = SUPERLATIVE_CATEGORIES;
const TOTAL = CATS.length;

const emptyNominee = (): Nominee => ({ fullName: "", reason: "" });

function emptyDraft(): Draft {
  return Object.fromEntries(
    CATS.map((c) => [c.id, Array.from({ length: MIN_NOMINEES }, emptyNominee)]),
  );
}

/** Хуучин ноорог/санал (1 хүнтэй байж болно) → дор хаяж MIN_NOMINEES мөртэй болгоно */
function padList(list: Nominee[] | undefined): Nominee[] {
  const l = (list ?? []).slice(0, MAX_NOMINEES);
  while (l.length < MIN_NOMINEES) l.push(emptyNominee());
  return l;
}

function fromAnswers(answers: BallotAnswer[]): Draft {
  const d = emptyDraft();
  for (const a of answers) if (d[a.categoryId]) d[a.categoryId] = padList(a.nominees);
  return d;
}

function toAnswers(d: Draft): BallotAnswer[] {
  return CATS.map((c) => ({ categoryId: c.id, nominees: d[c.id] ?? [] }));
}

const filled = (list: Nominee[]) => list.filter((n) => n.fullName.trim() || n.reason.trim());

/** Категори бүрэн эсэх: 2-3 хүн, бүгдэд нэр + шалтгаан, давхардалгүй */
function isComplete(list: Nominee[]) {
  const f = filled(list);
  if (f.length < MIN_NOMINEES || f.length > MAX_NOMINEES) return false;
  const keys = new Set<string>();
  for (const n of f) {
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

/* ───────────────────────── Нэр сонгогч ───────────────────────── */

function NamePicker({
  value,
  onChange,
  students,
  taken,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  students: string[];
  taken: Set<string>;
  placeholder: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();

  const options = useMemo(() => {
    const q = normalizeName(value);
    return students
      .filter((s) => !taken.has(normalizeName(s)))
      .filter((s) => !q || normalizeName(s).includes(q))
      .slice(0, 6);
  }, [students, taken, value]);

  const exact = students.some((s) => normalizeName(s) === normalizeName(value));
  const typed = value.trim().replace(/\s+/g, " ");
  // Жагсаалтад байхгүй нэрийг сурагч өөрөө бичиж болно
  const canWriteOwn = typed.length >= 2 && !exact;
  const items: { value: string; own: boolean }[] = [
    ...options.map((o) => ({ value: o, own: false })),
    ...(canWriteOwn ? [{ value: typed, own: true }] : []),
  ];
  const showNote = canWriteOwn && !open;

  const pick = (s: string) => {
    onChange(s);
    setOpen(false);
  };

  return (
    <div className="relative">
      <div className="relative">
        <input
          value={value}
          maxLength={MAX_NAME_LEN}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (!open || items.length === 0) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => (a + 1) % items.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => (a - 1 + items.length) % items.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              pick(items[Math.min(active, items.length - 1)].value);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          className={`w-full rounded-xl bg-surface-elevated border px-3.5 py-3 pr-9 text-sm font-semibold outline-none transition-colors ${
            exact ? "border-emerald-500/50" : "border-border focus:border-pink-500/60"
          }`}
        />
        {value && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-on-surface-muted hover:text-on-surface"
            aria-label="Нэр арилгах"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && items.length > 0 && !exact && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl border border-border bg-surface shadow-xl overflow-hidden"
        >
          {items.map((it, i) => (
            <li key={(it.own ? "own:" : "") + it.value} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(it.value)}
                onMouseEnter={() => setActive(i)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-sm transition-colors ${
                  i === active ? "bg-card-hover" : ""
                } ${it.own ? "border-t border-border-subtle" : ""}`}
              >
                {it.own ? (
                  <span className="w-7 h-7 rounded-full border border-dashed border-on-surface-muted text-on-surface-muted flex items-center justify-center shrink-0">
                    <Pencil size={12} />
                  </span>
                ) : (
                  <span className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400 to-pink-500 text-white text-[11px] font-black flex items-center justify-center shrink-0">
                    {it.value[0]}
                  </span>
                )}
                {it.own ? (
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{it.value}</span>
                    <span className="block text-[10px] text-on-surface-muted">
                      Жагсаалтад алга — ингэж бичих
                    </span>
                  </span>
                ) : (
                  <span className="truncate">{it.value}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {showNote && (
        <p className="text-[10px] text-on-surface-muted mt-1">
          Жагсаалтад байхгүй нэр — бичсэнээр чинь хадгална. Бүтэн нэрээ зөв бичээрэй.
        </p>
      )}
    </div>
  );
}

/* ───────────────────────── Үндсэн панел ───────────────────────── */

export default function SuperlativesPanel() {
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<string[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [submittedAt, setSubmittedAt] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [view, setView] = useState<View>("step");
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const draftKey = useRef("");
  const chipRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const topRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    draftKey.current = DRAFT_KEY_PREFIX + (localStorage.getItem("name") ?? "");
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/superlatives");
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (cancelled) return;
        setStudents(Array.isArray(data.students) ? data.students : []);
        setSubmittedAt(data.submittedAt ?? null);

        // Хадгалагдсан ноорог серверийн хувилбараас шинэ бол түүнийг сэргээнэ
        let local: { draft: Draft; savedAt: number } | null = null;
        try {
          const raw = localStorage.getItem(draftKey.current);
          if (raw) local = JSON.parse(raw);
        } catch {}
        let initial = emptyDraft();
        if (Array.isArray(data.answers)) {
          // Санал илгээсэн бол түгжигдэнэ: зөвхөн серверийн хувилбарыг харуулна
          initial = fromAnswers(data.answers);
          setView("done");
          try {
            localStorage.removeItem(draftKey.current);
          } catch {}
        } else if (local?.draft) {
          for (const c of CATS) initial[c.id] = padList(local.draft[c.id]);
          setDirty(true);
        }
        setDraft(initial);
        const firstOpen = CATS.findIndex((c) => !isComplete(initial[c.id]));
        setStep(firstOpen === -1 ? 0 : firstOpen);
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

  // Идэвхтэй категорийн chip-ийг төвд гүйлгэнэ. scrollIntoView бүх хуудсыг
  // (хэвтээ/босоо) гүйлгэдэг тул зөвхөн strip-ийг гараар гүйлгэнэ.
  useEffect(() => {
    const strip = stripRef.current;
    const chip = chipRefs.current[step];
    if (!strip || !chip) return;
    strip.scrollTo({
      left: chip.offsetLeft - strip.clientWidth / 2 + chip.clientWidth / 2,
      behavior: "smooth",
    });
  }, [step, view]);

  // Нэг удаа илгээсэн санал өөрчлөгдөхгүй
  const locked = !!submittedAt;

  const completeCount = useMemo(() => CATS.filter((c) => isComplete(draft[c.id])).length, [draft]);
  const allDone = completeCount === TOTAL;

  const update = useCallback((catId: string, fn: (list: Nominee[]) => Nominee[]) => {
    setDraft((prev) => ({ ...prev, [catId]: fn(prev[catId] ?? []) }));
    setDirty(true);
  }, []);

  const goTo = (i: number) => {
    setDir(i >= step ? 1 : -1);
    setStep(i);
    setShowErrors(false);
    setView("step");
  };

  const next = () => {
    if (!isComplete(draft[CATS[step].id])) {
      setShowErrors(true);
      toast.error(`${MIN_NOMINEES}-${MAX_NOMINEES} хүний нэр, шалтгааныг бөглөнө үү`);
      return;
    }
    if (step === TOTAL - 1) {
      setView("review");
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      goTo(step + 1);
    }
  };

  const submit = async () => {
    const firstIncomplete = CATS.findIndex((c) => !isComplete(draft[c.id]));
    const check = validateBallot(toAnswers(draft));
    if (!check.ok || firstIncomplete !== -1) {
      toast.error(check.ok ? "Бүх категорийг бөглөнө үү" : check.error);
      if (firstIncomplete !== -1) goTo(firstIncomplete);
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
      const wasSubmitted = !!submittedAt;
      setSubmittedAt(data.submittedAt);
      setDirty(false);
      try {
        localStorage.removeItem(draftKey.current);
      } catch {}
      toast.success(wasSubmitted ? "Санал хадгалагдлаа" : "Санал амжилттай илгээгдлээ 🎉");
      setView("done");
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Алдаа гарлаа");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-3xl border border-border-subtle bg-surface-elevated p-10 flex items-center justify-center">
        <Loader2 size={20} className="animate-spin text-on-surface-muted" />
      </div>
    );
  }

  const cat = CATS[step];
  const list = draft[cat.id] ?? [];

  return (
    <section ref={topRef} className="scroll-mt-20">
      {/* ── Толгой ── */}
      <div className="relative overflow-hidden rounded-3xl border border-border-subtle bg-surface-elevated p-5">
        <div className="absolute -top-20 -right-16 w-48 h-48 bg-gradient-to-br from-amber-400 to-pink-500 rounded-full blur-[90px] opacity-25 pointer-events-none" />
        <div className="relative flex items-center gap-4">
          {/* Явцын цагираг */}
          <div className="relative w-14 h-14 shrink-0">
            <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90">
              <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3" className="stroke-border-subtle" />
              <circle
                cx="18"
                cy="18"
                r="15.5"
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                stroke="url(#sp-grad)"
                strokeDasharray={`${(completeCount / TOTAL) * 97.4} 97.4`}
                className="transition-[stroke-dasharray] duration-500"
              />
              <defs>
                <linearGradient id="sp-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fbbf24" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <Award size={20} className="text-pink-500" />
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-black text-base leading-tight">12-р ангийн &quot;Хамгийн хамгийн&quot;</h2>
            <p className="text-xs text-on-surface-muted mt-1">
              {completeCount}/{TOTAL} бөглөсөн •{" "}
              {submittedAt && !dirty ? (
                <span className="text-emerald-500 font-bold">
                  Илгээсэн {formatDate(submittedAt)}
                </span>
              ) : submittedAt ? (
                <span className="text-amber-500 font-bold">Өөрчлөлт илгээгээгүй</span>
              ) : (
                "Илгээгээгүй"
              )}
            </p>
          </div>
        </div>
        {view === "step" && (
          <p className="relative text-[11px] text-on-surface-muted mt-3 leading-relaxed">
            Категори бүрт ангийнхнаасаа <b className="text-on-surface">{MIN_NOMINEES}-{MAX_NOMINEES}</b> хүнийг
            бүтэн нэрээр нь сонгоод, яагаад сонгосноо бичээрэй. Санал нэг л удаа өгөгдөнө, илгээсний дараа өөрчлөх боломжгүй.
          </p>
        )}
      </div>

      {/* ── Категорийн chip-үүд ── */}
      {view !== "done" && !locked && (
        <div ref={stripRef} className="relative mt-3 overflow-x-auto no-scrollbar [contain:inline-size]">
          <div className="flex gap-1.5 w-max py-1.5 px-1">
            {CATS.map((c, i) => {
              const done = isComplete(draft[c.id]);
              const current = view === "step" && i === step;
              return (
                <button
                  key={c.id}
                  ref={(el) => {
                    chipRefs.current[i] = el;
                  }}
                  onClick={() => goTo(i)}
                  title={c.title}
                  aria-label={`${i + 1}. ${c.title}${done ? " (бөглөсөн)" : ""}`}
                  className={`relative w-10 h-10 rounded-xl flex items-center justify-center text-lg transition-all ${
                    current
                      ? "bg-gradient-to-br from-amber-400 to-pink-500 shadow-lg shadow-pink-500/25 scale-110"
                      : done
                        ? "bg-emerald-500/10 border border-emerald-500/30"
                        : "bg-surface-elevated border border-border-subtle hover:border-border"
                  }`}
                >
                  {c.emoji}
                  {done && !current && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Алхам ── */}
      {view === "step" && (
        <div className="mt-3 rounded-3xl border border-border-subtle bg-surface-elevated overflow-hidden">
          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={cat.id}
              custom={dir}
              initial={{ opacity: 0, x: dir * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -40 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="p-5"
            >
              <div className="text-center mb-5">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-on-surface-muted">
                  {step + 1} / {TOTAL}
                </p>
                <div className="text-5xl my-2">{cat.emoji}</div>
                <h3 className="text-xl font-black tracking-tight">{cat.title}</h3>
              </div>

              <div className="space-y-3">
                {list.map((n, i) => {
                  const others = new Set(
                    list.filter((_, j) => j !== i).map((x) => normalizeName(x.fullName)).filter(Boolean),
                  );
                  const required = i < MIN_NOMINEES;
                  const err =
                    showErrors &&
                    (required || n.fullName.trim() || n.reason.trim()) &&
                    (n.fullName.trim().length < 2 || n.reason.trim().length < 2);
                  return (
                    <div
                      key={i}
                      className={`rounded-2xl border p-3 space-y-2 transition-colors ${
                        err ? "border-red-500/50 bg-red-500/[0.04]" : "border-border-subtle bg-surface-alt/50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-muted">
                          {i + 1}-р хүн {required ? "• заавал" : "• нэмэлт"}
                        </span>
                        {!required && (
                          <button
                            type="button"
                            onClick={() => update(cat.id, (l) => l.filter((_, j) => j !== i))}
                            className="p-1 rounded-lg text-on-surface-muted hover:text-red-500 transition-colors"
                            aria-label="Хасах"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      <NamePicker
                        value={n.fullName}
                        students={students}
                        taken={others}
                        placeholder="Нэрээ хайх эсвэл бүтэн нэр бичих"
                        onChange={(v) =>
                          update(cat.id, (l) => l.map((x, j) => (j === i ? { ...x, fullName: v } : x)))
                        }
                      />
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
                        className="w-full rounded-xl bg-surface-elevated border border-border px-3.5 py-2.5 text-sm outline-none focus:border-pink-500/60 transition-colors resize-none"
                      />
                    </div>
                  );
                })}

                {list.length < MAX_NOMINEES && (
                  <button
                    type="button"
                    onClick={() => update(cat.id, (l) => [...l, emptyNominee()])}
                    className="w-full flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border py-3 text-xs font-bold text-on-surface-muted hover:text-on-surface hover:border-on-surface-muted transition-colors"
                  >
                    <Plus size={14} /> 3 дахь хүн нэмэх (заавал биш)
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Навигаци */}
          <div className="flex items-center gap-2 p-3 border-t border-border-subtle bg-surface-alt/40">
            <button
              type="button"
              onClick={() => goTo(Math.max(0, step - 1))}
              disabled={step === 0}
              className="flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-bold text-on-surface-muted hover:text-on-surface hover:bg-card-hover disabled:opacity-30 transition-colors"
            >
              <ArrowLeft size={16} /> Өмнөх
            </button>
            <button
              type="button"
              onClick={next}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-black text-white bg-gradient-to-r from-amber-400 to-pink-500 shadow-lg shadow-pink-500/20 active:scale-[0.98] transition-transform"
            >
              {step === TOTAL - 1 ? (
                <>
                  <ClipboardCheck size={16} /> Шалгаад илгээх
                </>
              ) : (
                <>
                  Дараах <ArrowRight size={16} />
                </>
              )}
            </button>
          </div>
          {allDone && step !== TOTAL - 1 && (
            <button
              type="button"
              onClick={() => setView("review")}
              className="w-full text-xs font-bold text-pink-500 py-2.5 border-t border-border-subtle hover:bg-card-hover transition-colors"
            >
              Бүгдийг бөглөсөн — шалгаад илгээх →
            </button>
          )}
        </div>
      )}

      {/* ── Шалгах ── */}
      {view === "review" && (
        <div className="mt-3 space-y-3">
          <div className="rounded-3xl border border-border-subtle bg-surface-elevated divide-y divide-border-subtle overflow-hidden">
            {CATS.map((c, i) => {
              const names = filled(draft[c.id]).map((n) => n.fullName);
              const ok = isComplete(draft[c.id]);
              return (
                <button
                  key={c.id}
                  onClick={() => !locked && goTo(i)}
                  disabled={locked}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left enabled:hover:bg-card-hover transition-colors"
                >
                  <span className="text-xl w-7 text-center shrink-0">{c.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-on-surface-muted">{c.title}</p>
                    <p className={`text-sm font-semibold truncate ${ok ? "" : "text-red-500"}`}>
                      {names.length ? names.join(", ") : "Бөглөөгүй"}
                    </p>
                  </div>
                  {!locked && <Pencil size={14} className="text-on-surface-muted shrink-0" />}
                </button>
              );
            })}
          </div>
          {locked ? (
            <button
              type="button"
              onClick={() => setView("done")}
              className="w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 font-bold text-sm border border-border hover:bg-card-hover transition-colors"
            >
              <ArrowLeft size={16} /> Буцах
            </button>
          ) : (
          <>
          <p className="text-xs text-amber-500 font-bold text-center">
            Илгээсний дараа саналаа өөрчлөх боломжгүй. Сайн шалгаарай.
          </p>
          <button
            type="button"
            onClick={submit}
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 rounded-2xl py-4 font-black text-sm text-white bg-gradient-to-r from-amber-400 to-pink-500 shadow-xl shadow-pink-500/20 active:scale-[0.98] transition-transform disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                <Send size={16} /> Санал илгээх
              </>
            )}
          </button>
          </>
          )}
        </div>
      )}

      {/* ── Илгээсэн ── */}
      {view === "done" && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-3 rounded-3xl border border-emerald-500/25 bg-emerald-500/[0.06] p-6 text-center"
        >
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25">
            <Check size={26} strokeWidth={3} />
          </div>
          <p className="font-black text-lg mt-3">Санал илгээгдсэн 🎉</p>
          <p className="text-xs text-on-surface-muted mt-1">
            Баярлалаа! Санал нэг удаа өгөгддөг тул өөрчлөх боломжгүй.
          </p>
          <button
            type="button"
            onClick={() => setView("review")}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold border border-border hover:bg-card-hover transition-colors"
          >
            <Eye size={14} /> Саналаа харах
          </button>
        </motion.div>
      )}
    </section>
  );
}
