"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ChevronDown,
  Download,
  GraduationCap,
  Loader2,
  LogOut,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import LogoutConfirm from "@/app/_components/LogoutConfirm";
import ThemeToggle from "@/app/_components/ThemeToggle";

type Nominee = { name: string; votes: number; reasons: string[] };
type CategoryResult = { id: string; title: string; emoji: string; nominees: Nominee[] };
type Data = {
  totalBallots: number;
  totalStudents: number;
  lastUpdated: string | null;
  results: CategoryResult[];
  participation: { name: string; voted: boolean }[];
};

function csvCell(v: string | number) {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(data: Data) {
  const rows: (string | number)[][] = [["Категори", "Байр", "Нэр", "Санал", "Шалтгаанууд"]];
  for (const c of data.results) {
    c.nominees.forEach((n, i) => rows.push([c.title, i + 1, n.name, n.votes, n.reasons.join(" | ")]));
  }
  // BOM: Excel кирилл үсгийг зөв уншина
  const blob = new Blob(["﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "12d-hamgiin-hamgiin.csv";
  a.click();
  URL.revokeObjectURL(url);
}

export default function TeacherPage() {
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showLogout, setShowLogout] = useState(false);
  const [showPending, setShowPending] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/teacher/superlatives");
      if (!res.ok) throw new Error();
      setData(await res.json());
    } catch {
      toast.error("Дүнг ачаалахад алдаа гарлаа");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.results;
    return data.results.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.nominees.some((n) => n.name.toLowerCase().includes(q)),
    );
  }, [data, query]);

  const pending = data?.participation.filter((p) => !p.voted) ?? [];
  const pct = data && data.totalStudents ? Math.round((data.totalBallots / data.totalStudents) * 100) : 0;

  return (
    <div className="min-h-screen bg-surface text-on-surface font-sans">
      <header className="sticky top-0 z-20 bg-surface/85 backdrop-blur-xl border-b border-border px-4 py-3 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0">
          <GraduationCap size={17} className="text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="font-black text-sm leading-tight">Багшийн хэсэг</h1>
          <p className="text-[10px] text-on-surface-muted">12Д • &quot;Хамгийн хамгийн&quot; нэгтгэл</p>
        </div>
        <button
          onClick={load}
          disabled={refreshing}
          className="p-2 rounded-xl hover:bg-card-hover transition-colors"
          aria-label="Шинэчлэх"
        >
          <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
        </button>
        <ThemeToggle />
        <button
          onClick={() => setShowLogout(true)}
          className="p-2 rounded-xl hover:bg-red-500/10 hover:text-red-400 transition-colors"
          aria-label="Гарах"
        >
          <LogOut size={16} />
        </button>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-5 pb-16">
        {loading || !data ? (
          <div className="flex justify-center py-20">
            <Loader2 className="animate-spin text-on-surface-muted" />
          </div>
        ) : (
          <>
            {/* Summary */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-2xl border border-border-subtle bg-surface-elevated p-4">
                <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-muted">
                  Санал өгсөн
                </p>
                <p className="text-2xl font-black mt-1 tabular-nums">
                  {data.totalBallots}
                  <span className="text-sm text-on-surface-muted font-bold">/{data.totalStudents}</span>
                </p>
                <div className="h-1.5 rounded-full bg-border-subtle mt-2 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-orange-500"
                    style={{ width: `${Math.min(pct, 100)}%` }}
                  />
                </div>
              </div>
              <button
                onClick={() => downloadCsv(data)}
                disabled={data.totalBallots === 0}
                className="rounded-2xl border border-border-subtle bg-surface-elevated p-4 text-left hover:bg-card-hover transition-colors disabled:opacity-50"
              >
                <Download size={18} className="text-amber-400" />
                <p className="font-bold text-sm mt-2">CSV татах</p>
                <p className="text-[10px] text-on-surface-muted">Excel-д нээнэ</p>
              </button>
            </div>

            {/* Participation */}
            <div className="rounded-2xl border border-border-subtle bg-surface-elevated mb-4">
              <button
                onClick={() => setShowPending((v) => !v)}
                className="w-full flex items-center gap-3 px-4 py-3 text-left"
              >
                <Users size={16} className="text-on-surface-muted" />
                <span className="flex-1 text-sm font-bold">
                  Санал өгөөгүй: {pending.length} сурагч
                </span>
                <ChevronDown
                  size={16}
                  className={`text-on-surface-muted transition-transform ${showPending ? "rotate-180" : ""}`}
                />
              </button>
              {showPending && (
                <div className="px-4 pb-4 flex flex-wrap gap-1.5">
                  {data.participation.map((p) => (
                    <span
                      key={p.name}
                      className={`text-[11px] px-2 py-1 rounded-lg border ${
                        p.voted
                          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                          : "border-border bg-surface-alt text-on-surface-muted"
                      }`}
                    >
                      {p.voted ? "✓ " : ""}
                      {p.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Search */}
            <div className="relative mb-3">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Категори эсвэл сурагч хайх"
                className="w-full rounded-xl bg-surface-elevated border border-border-subtle pl-9 pr-3 py-2.5 text-sm outline-none focus:border-amber-500/50"
              />
            </div>

            {data.totalBallots === 0 ? (
              <div className="text-center py-16 rounded-3xl border border-border-subtle bg-surface-elevated">
                <p className="text-4xl mb-3 opacity-40">🗳️</p>
                <p className="text-sm text-on-surface-muted">Одоогоор санал ирээгүй байна</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filtered.map((c) => {
                  const isOpen = open === c.id;
                  const top = c.nominees[0];
                  const max = top?.votes ?? 1;
                  return (
                    <div key={c.id} className="rounded-2xl border border-border-subtle bg-surface-elevated">
                      <button
                        onClick={() => setOpen(isOpen ? null : c.id)}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left"
                        aria-expanded={isOpen}
                      >
                        <span className="text-xl w-7 text-center shrink-0">{c.emoji}</span>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm leading-tight">{c.title}</p>
                          <p className="text-xs text-on-surface-muted truncate mt-0.5">
                            {top ? (
                              <>
                                🥇 <span className="text-on-surface font-semibold">{top.name}</span> •{" "}
                                {top.votes} санал
                              </>
                            ) : (
                              "Санал алга"
                            )}
                          </p>
                        </div>
                        <ChevronDown
                          size={16}
                          className={`text-on-surface-muted shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                        />
                      </button>

                      {isOpen && (
                        <div className="px-4 pb-4 space-y-3">
                          {c.nominees.map((n, i) => (
                            <details key={n.name} className="group rounded-xl border border-border-subtle bg-surface-alt/50 p-3">
                              <summary className="list-none cursor-pointer">
                                <div className="flex items-center gap-2 text-sm">
                                  <span className="w-5 text-[11px] font-black text-on-surface-muted tabular-nums">
                                    {i + 1}
                                  </span>
                                  <span className="flex-1 min-w-0 font-semibold truncate">{n.name}</span>
                                  <span className="text-xs font-black tabular-nums">{n.votes}</span>
                                </div>
                                <div className="ml-7 mt-1.5 h-1.5 rounded-full bg-border-subtle overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                                    style={{ width: `${(n.votes / max) * 100}%` }}
                                  />
                                </div>
                                <p className="ml-7 mt-1 text-[10px] text-on-surface-muted group-open:hidden">
                                  Шалтгаан харах ({n.reasons.length})
                                </p>
                              </summary>
                              <ul className="ml-7 mt-2 space-y-1.5">
                                {n.reasons.map((r, j) => (
                                  <li
                                    key={j}
                                    className="text-xs text-on-surface-muted leading-relaxed border-l-2 border-amber-500/30 pl-2"
                                  >
                                    {r}
                                  </li>
                                ))}
                              </ul>
                            </details>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filtered.length === 0 && (
                  <p className="text-center text-sm text-on-surface-muted py-8">Илэрц олдсонгүй</p>
                )}
              </div>
            )}

            <p className="text-[10px] text-on-surface-muted text-center mt-6">
              Хэн хэнд санал өгсөн нь нууц. Ижил нэрийг автоматаар нэгтгэсэн.
            </p>
          </>
        )}
      </main>

      <LogoutConfirm open={showLogout} onClose={() => setShowLogout(false)} />
    </div>
  );
}
