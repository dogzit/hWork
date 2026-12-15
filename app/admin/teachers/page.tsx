"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowLeft, Copy, GraduationCap, Loader2, Plus, Trash2 } from "lucide-react";

type Invite = {
  id: string;
  code: string;
  createdBy: string;
  usedBy: string | null;
  usedAt: string | null;
  expiresAt: string;
  createdAt: string;
};
type Teacher = { id: string; email: string; fullName: string; createdAt: string };

function fmt(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

export default function AdminTeachersPage() {
  const router = useRouter();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [origin, setOrigin] = useState("");
  const [form, setForm] = useState({ fullName: "", email: "", password: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/teacher-invites");
      if (!res.ok) throw new Error();
      const d = await res.json();
      setInvites(d.invites);
      setTeachers(d.teachers);
    } catch {
      toast.error("Ачаалахад алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setOrigin(window.location.origin);
    load();
  }, [load]);

  const linkFor = (code: string) => `${origin}/teacher/join?code=${code}`;

  const copy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(linkFor(code));
      toast.success("Урилгын холбоос хуулагдлаа");
    } catch {
      toast.error("Хуулж чадсангүй");
    }
  };

  const create = async () => {
    setCreating(true);
    try {
      const res = await fetch("/api/admin/teacher-invites", { method: "POST" });
      if (!res.ok) throw new Error();
      const inv: Invite = await res.json();
      setInvites((prev) => [inv, ...prev]);
      await copy(inv.code);
    } catch {
      toast.error("Урилга үүсгэж чадсангүй");
    } finally {
      setCreating(false);
    }
  };

  const revoke = async (id: string) => {
    const res = await fetch(`/api/admin/teacher-invites?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setInvites((prev) => prev.filter((i) => i.id !== id));
      toast.success("Урилга цуцлагдлаа");
    } else {
      toast.error("Цуцалж чадсангүй");
    }
  };

  const createTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/teachers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d?.error ?? "Алдаа гарлаа");
      setTeachers((prev) => [...prev, d]);
      setForm({ fullName: "", email: "", password: "" });
      toast.success("Багшийн бүртгэл үүслээ. Email, нууц үгийг багшид өгнө үү.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Алдаа гарлаа");
    } finally {
      setSaving(false);
    }
  };

  const removeTeacher = async (t: Teacher) => {
    if (!window.confirm(`${t.fullName} (${t.email}) багшийн бүртгэлийг хасах уу?`)) return;
    const res = await fetch(`/api/admin/teachers?id=${encodeURIComponent(t.id)}`, { method: "DELETE" });
    if (res.ok) {
      setTeachers((prev) => prev.filter((x) => x.id !== t.id));
      toast.success("Хасагдлаа");
    } else {
      toast.error("Хасаж чадсангүй");
    }
  };

  const now = Date.now();
  const inputCls =
    "w-full rounded-xl bg-surface-elevated border border-border px-3 py-2.5 text-sm outline-none focus:border-amber-500/60";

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
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shrink-0">
          <GraduationCap size={15} className="text-white" />
        </div>
        <div className="min-w-0">
          <h1 className="font-bold text-sm">Багш урих</h1>
          <p className="text-[10px] text-on-surface-muted">
            Багш зөвхөн &quot;Хамгийн хамгийн&quot; нэгтгэлийг харна
          </p>
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-6 space-y-6">
        <button
          onClick={create}
          disabled={creating}
          className="w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 font-black text-sm bg-gradient-to-r from-amber-400 to-orange-500 text-white disabled:opacity-60 active:scale-[0.98] transition-all"
        >
          {creating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
          Шинэ урилгын холбоос үүсгэх
        </button>
        <p className="text-xs text-on-surface-muted -mt-4">
          Холбоос 7 хоног хүчинтэй, зөвхөн 1 удаа ашиглагдана. Багш өөрийн email, нууц үгээ үүсгэнэ.
          Нэвтрэх хаяг: <span className="font-mono">{origin}/teacher/login</span>
        </p>

        <form
          onSubmit={createTeacher}
          className="rounded-2xl border border-border-subtle bg-surface-elevated p-4 space-y-2"
        >
          <p className="text-[10px] font-black uppercase tracking-widest text-on-surface-muted">
            Эсвэл шууд бүртгэх
          </p>
          <input
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="Багшийн бүтэн нэр"
            className={inputCls}
          />
          <div className="grid sm:grid-cols-2 gap-2">
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Email"
              autoComplete="off"
              className={inputCls}
            />
            <input
              type="text"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Нууц үг (8+ тэмдэгт)"
              autoComplete="new-password"
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold border border-amber-500/40 text-amber-500 hover:bg-amber-500/10 disabled:opacity-60 transition-colors"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Багш бүртгэх
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="animate-spin text-on-surface-muted" />
          </div>
        ) : (
          <>
            <section>
              <h2 className="text-[10px] font-black uppercase tracking-widest text-on-surface-muted mb-2">
                Бүртгэлтэй багш ({teachers.length})
              </h2>
              {teachers.length === 0 ? (
                <p className="text-sm text-on-surface-muted">Одоогоор алга</p>
              ) : (
                <div className="space-y-2">
                  {teachers.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center gap-3 p-3 rounded-2xl border border-amber-500/20 bg-amber-500/5"
                    >
                      <GraduationCap size={16} className="text-amber-400" />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm truncate">{t.fullName}</p>
                        <p className="text-[10px] text-on-surface-muted truncate">
                          {t.email} • {fmt(t.createdAt)}
                        </p>
                      </div>
                      <button
                        onClick={() => removeTeacher(t)}
                        className="p-2 rounded-xl text-red-500 hover:bg-red-500/10 transition-colors"
                        aria-label="Багшийг хасах"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="text-[10px] font-black uppercase tracking-widest text-on-surface-muted mb-2">
                Урилгууд
              </h2>
              {invites.length === 0 ? (
                <p className="text-sm text-on-surface-muted">Урилга үүсгээгүй байна</p>
              ) : (
                <div className="space-y-2">
                  {invites.map((inv) => {
                    const expired = new Date(inv.expiresAt).getTime() < now;
                    const status = inv.usedBy
                      ? { label: `Ашигласан: ${inv.usedBy}`, cls: "text-emerald-400" }
                      : expired
                        ? { label: "Хугацаа дууссан", cls: "text-on-surface-muted" }
                        : { label: `Хүчинтэй • ${fmt(inv.expiresAt)} хүртэл`, cls: "text-amber-400" };
                    const active = !inv.usedBy && !expired;
                    return (
                      <div
                        key={inv.id}
                        className="flex items-center gap-3 p-3 rounded-2xl border border-border-subtle bg-surface-elevated"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-mono text-xs truncate">{inv.code}</p>
                          <p className={`text-[10px] font-bold ${status.cls}`}>{status.label}</p>
                        </div>
                        {active && (
                          <>
                            <button
                              onClick={() => copy(inv.code)}
                              className="p-2 rounded-xl hover:bg-card-hover transition-colors"
                              aria-label="Холбоос хуулах"
                            >
                              <Copy size={15} />
                            </button>
                            <button
                              onClick={() => revoke(inv.id)}
                              className="p-2 rounded-xl text-red-400 hover:bg-red-500/10 transition-colors"
                              aria-label="Цуцлах"
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
