"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Award,
  BookOpen,
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  Search,
  Users,
} from "lucide-react";
import ThemeToggle from "@/app/_components/ThemeToggle";
import SuperlativesResults from "./_components/SuperlativesResults";

type Student = { name: string; fullName: string; avatar: string | null; completed: number };
type Overview = {
  cards: { students: number; hworks: number; ballots: number };
  students: Student[];
  recentHworks: { id: string; title: string; subject: string; date: string; done: number }[];
  timetable: { day: string; lessonNumber: number; subject: string }[];
};

const DAYS: { key: string; label: string }[] = [
  { key: "MONDAY", label: "Даваа" },
  { key: "TUESDAY", label: "Мягмар" },
  { key: "WEDNESDAY", label: "Лхагва" },
  { key: "THURSDAY", label: "Пүрэв" },
  { key: "FRIDAY", label: "Баасан" },
];

const TABS = [
  { key: "overview", label: "Тойм", icon: LayoutDashboard },
  { key: "vote", label: "Хамгийн хамгийн", icon: Award },
  { key: "students", label: "Сурагчид", icon: Users },
] as const;
type TabKey = (typeof TABS)[number]["key"];

function fmtDate(iso: string) {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function Avatar({ s }: { s: Student }) {
  return (
    <div className="w-9 h-9 rounded-full overflow-hidden bg-surface-alt border border-border shrink-0 flex items-center justify-center">
      {s.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={s.avatar} alt="" className="w-full h-full object-cover" />
      ) : (
        <span className="font-black text-xs text-on-surface-muted">{s.fullName[0]}</span>
      )}
    </div>
  );
}

function Card({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-border-subtle bg-surface-elevated p-4">
      <h2 className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-on-surface-muted mb-3">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function TeacherPage() {
  const [tab, setTab] = useState<TabKey>("overview");
  const [me, setMe] = useState<{ name: string; email: string } | null>(null);
  const [data, setData] = useState<Overview | null>(null);
  const [query, setQuery] = useState("");
  const [day, setDay] = useState(() => {
    const d = new Date().getDay(); // 0 = Ням
    return DAYS[d >= 1 && d <= 5 ? d - 1 : 0].key;
  });
  const [loggingOut, setLoggingOut] = useState(false);

  const load = useCallback(async () => {
    try {
      const [meRes, ovRes] = await Promise.all([
        fetch("/api/teacher/me"),
        fetch("/api/teacher/overview"),
      ]);
      if (meRes.status === 401 || ovRes.status === 401) {
        window.location.href = "/teacher/login";
        return;
      }
      setMe(await meRes.json());
      setData(await ovRes.json());
    } catch {
      toast.error("Ачаалахад алдаа гарлаа");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const logout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/teacher/logout", { method: "POST" });
    } finally {
      window.location.href = "/teacher/login";
    }
  };

  const students = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = data?.students ?? [];
    return q ? list.filter((s) => s.fullName.toLowerCase().includes(q)) : list;
  }, [data, query]);

  const lessons = (data?.timetable ?? []).filter((t) => t.day === day);
  const total = data?.cards.hworks ?? 0;

  return (
    <div className="min-h-screen bg-surface text-on-surface font-sans">
      <header className="sticky top-0 z-20 bg-surface/85 backdrop-blur-xl border-b border-border">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0">
            <GraduationCap size={17} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="font-black text-sm leading-tight truncate">
              {me?.name ? `Сайн байна уу, ${me.name}` : "Багшийн хэсэг"}
            </h1>
            <p className="text-[10px] text-on-surface-muted">12Д анги • Багшийн хэсэг</p>
          </div>
          <ThemeToggle />
          <button
            onClick={logout}
            disabled={loggingOut}
            className="p-2 rounded-xl hover:bg-red-500/10 hover:text-red-500 transition-colors"
            aria-label="Гарах"
          >
            {loggingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
          </button>
        </div>
        <nav className="max-w-3xl mx-auto px-4 flex gap-1 overflow-x-auto" role="tablist">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={active}
                onClick={() => setTab(t.key)}
                className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-bold whitespace-nowrap border-b-2 transition-colors ${
                  active
                    ? "border-amber-500 text-on-surface"
                    : "border-transparent text-on-surface-muted hover:text-on-surface"
                }`}
              >
                <Icon size={14} />
                {t.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-5 pb-16">
        {tab === "vote" ? (
          <SuperlativesResults />
        ) : !data ? (
          <div className="flex justify-center py-20">
            <Loader2 className="animate-spin text-on-surface-muted" />
          </div>
        ) : tab === "overview" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Сурагч", value: data.cards.students, icon: Users },
                { label: "Даалгавар", value: data.cards.hworks, icon: BookOpen },
                { label: "Санал өгсөн", value: data.cards.ballots, icon: Award },
              ].map((c) => (
                <div key={c.label} className="rounded-2xl border border-border-subtle bg-surface-elevated p-4">
                  <c.icon size={16} className="text-amber-500" />
                  <p className="text-2xl font-black tabular-nums mt-2">{c.value}</p>
                  <p className="text-[11px] text-on-surface-muted font-bold">{c.label}</p>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <Card title="Хичээлийн хуваарь" icon={<CalendarDays size={13} />}>
                <div className="flex gap-1 mb-3 overflow-x-auto">
                  {DAYS.map((d) => (
                    <button
                      key={d.key}
                      onClick={() => setDay(d.key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                        day === d.key
                          ? "bg-amber-500 text-white"
                          : "bg-surface-alt text-on-surface-muted hover:text-on-surface"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                {lessons.length === 0 ? (
                  <p className="text-sm text-on-surface-muted">Хичээл оруулаагүй</p>
                ) : (
                  <ol className="space-y-1.5">
                    {lessons.map((l) => (
                      <li key={l.lessonNumber} className="flex items-center gap-3 text-sm">
                        <span className="w-6 h-6 rounded-lg bg-surface-alt text-[11px] font-black flex items-center justify-center tabular-nums">
                          {l.lessonNumber}
                        </span>
                        {l.subject}
                      </li>
                    ))}
                  </ol>
                )}
              </Card>

              <Card title="Сүүлийн даалгавар" icon={<BookOpen size={13} />}>
                {data.recentHworks.length === 0 ? (
                  <p className="text-sm text-on-surface-muted">Даалгавар алга</p>
                ) : (
                  <ul className="space-y-2.5">
                    {data.recentHworks.map((h) => (
                      <li key={h.id} className="flex items-start gap-3">
                        <span className="text-[11px] font-bold text-on-surface-muted tabular-nums w-9 shrink-0 pt-0.5">
                          {fmtDate(h.date)}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold truncate">{h.title}</p>
                          <p className="text-[11px] text-on-surface-muted">
                            {h.subject} • {h.done}/{data.cards.students} хийсэн
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        ) : (
          <div>
            <div className="relative mb-3">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Сурагч хайх"
                className="w-full rounded-xl bg-surface-elevated border border-border-subtle pl-9 pr-3 py-2.5 text-sm outline-none focus:border-amber-500/50"
              />
            </div>
            <p className="text-[11px] text-on-surface-muted mb-2">
              {students.length} сурагч • Даалгавар хийсэн тоо (нийт {total})
            </p>
            <ul className="space-y-1.5">
              {students.map((s) => {
                const pct = total ? Math.round((s.completed / total) * 100) : 0;
                return (
                  <li
                    key={s.name}
                    className="flex items-center gap-3 p-3 rounded-2xl border border-border-subtle bg-surface-elevated"
                  >
                    <Avatar s={s} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate">{s.fullName}</p>
                      <div className="mt-1.5 h-1.5 rounded-full bg-border-subtle overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-xs font-black tabular-nums shrink-0">
                      {s.completed}/{total}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}
