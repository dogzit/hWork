"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronDown, Eye, Loader2, Lock, Search } from "lucide-react";
import type { Nominee } from "@/lib/superlatives";

type Voter = {
  voterName: string;
  voterFullName: string;
  submittedAt: string;
  answers: { categoryId: string; title: string; emoji: string; nominees: Nominee[] }[];
};

function fmt(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

/** Хэн хэнд санал өгсөн — зөвхөн zoloo харна (API нь өөрөө шалгана) */
export default function AdminVotesPage() {
  const router = useRouter();
  const [voters, setVoters] = useState<Voter[] | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/admin/vote-details")
      .then(async (r) => {
        if (r.status === 403 || r.status === 401) {
          setForbidden(true);
          return;
        }
        const d = await r.json();
        setVoters(d.voters ?? []);
      })
      .catch(() => setForbidden(true));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!voters || !q) return voters ?? [];
    return voters.filter(
      (v) =>
        v.voterFullName.toLowerCase().includes(q) ||
        v.answers.some((a) => a.nominees.some((n) => n.fullName.toLowerCase().includes(q))),
    );
  }, [voters, query]);

  return (
    <div className="min-h-screen bg-surface text-on-surface font-sans">
      <div className="sticky top-0 z-10 bg-surface/80 backdrop-blur-xl border-b border-border px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => router.push("/admin")}
          className="p-2 hover:bg-card-hover rounded-xl transition-all"
          aria-label="Буцах"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-pink-500 flex items-center justify-center shrink-0">
          <Eye size={15} className="text-white" />
        </div>
        <div className="min-w-0">
          <h1 className="font-bold text-sm">Хэн хэнд санал өгсөн</h1>
          <p className="text-[10px] text-on-surface-muted">
            {voters ? `${voters.length} хүн санал өгсөн • зөвхөн танд харагдана` : "Ачааллаж байна..."}
          </p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 sm:p-6">
        {forbidden ? (
          <div className="text-center py-20 rounded-3xl border border-border-subtle bg-surface-elevated">
            <Lock size={28} className="mx-auto text-on-surface-muted mb-3" />
            <p className="text-sm text-on-surface-muted">Энэ хэсгийг харах эрхгүй байна</p>
          </div>
        ) : !voters ? (
          <div className="flex justify-center py-20">
            <Loader2 className="animate-spin text-on-surface-muted" />
          </div>
        ) : voters.length === 0 ? (
          <div className="text-center py-20 rounded-3xl border border-border-subtle bg-surface-elevated">
            <p className="text-4xl mb-3 opacity-40">🗳️</p>
            <p className="text-sm text-on-surface-muted">Одоогоор санал ирээгүй байна</p>
          </div>
        ) : (
          <>
            <div className="relative mb-3">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-muted"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Санал өгсөн эсвэл сонгогдсон хүнээр хайх"
                className="w-full rounded-xl bg-surface-elevated border border-border-subtle pl-9 pr-3 py-2.5 text-sm outline-none focus:border-pink-500/50"
              />
            </div>
            <div className="space-y-2">
              {filtered.map((v) => {
                const isOpen = open === v.voterName;
                return (
                  <div
                    key={v.voterName}
                    className="rounded-2xl border border-border-subtle bg-surface-elevated"
                  >
                    <button
                      onClick={() => setOpen(isOpen ? null : v.voterName)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left"
                      aria-expanded={isOpen}
                    >
                      <span className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-pink-500 text-white text-xs font-black flex items-center justify-center shrink-0">
                        {v.voterFullName[0]}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm truncate">{v.voterFullName}</p>
                        <p className="text-[10px] text-on-surface-muted">
                          @{v.voterName} • {fmt(v.submittedAt)}
                        </p>
                      </div>
                      <ChevronDown
                        size={16}
                        className={`text-on-surface-muted transition-transform ${isOpen ? "rotate-180" : ""}`}
                      />
                    </button>
                    {isOpen && (
                      <ul className="px-4 pb-4 space-y-2.5">
                        {v.answers.map((a) => (
                          <li key={a.categoryId} className="rounded-xl bg-surface-alt/60 p-3">
                            <p className="text-[11px] font-black text-on-surface-muted mb-1.5">
                              {a.emoji} {a.title}
                            </p>
                            <ul className="space-y-1">
                              {a.nominees.map((n, i) => (
                                <li key={i} className="text-sm">
                                  <span className="font-semibold">{n.fullName}</span>
                                  <span className="text-on-surface-muted"> — {n.reason}</span>
                                </li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
