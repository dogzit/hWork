"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { GraduationCap, Loader2 } from "lucide-react";

const MIN_PASSWORD_LEN = 8;

function JoinForm() {
  const params = useSearchParams();
  const code = params.get("code")?.trim() ?? "";
  const [valid, setValid] = useState<boolean | null>(code ? null : false);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!code) return;
    fetch(`/api/teacher/join?code=${encodeURIComponent(code)}`)
      .then((r) => r.json())
      .then((d) => setValid(!!d.valid))
      .catch(() => setValid(false));
  }, [code]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!fullName.trim()) return setError("Бүтэн нэрээ оруулна уу.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError("Зөв email оруулна уу.");
    if (password.length < MIN_PASSWORD_LEN)
      return setError(`Нууц үг дор хаяж ${MIN_PASSWORD_LEN} тэмдэгт байна.`);
    if (password !== password2) return setError("Нууц үг таарахгүй байна.");
    setLoading(true);
    try {
      const res = await fetch("/api/teacher/join", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code, email: email.trim(), fullName: fullName.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Алдаа гарлаа.");
        setLoading(false);
        return;
      }
      window.location.href = "/teacher";
    } catch {
      setError("Сервертэй холбогдож чадсангүй.");
      setLoading(false);
    }
  }

  const inputCls =
    "w-full rounded-xl bg-surface-elevated border border-border px-4 py-3 text-sm outline-none focus:border-amber-500/60 transition-colors";

  return (
    <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-5">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/20 mb-4">
            <GraduationCap size={26} className="text-white" />
          </div>
          <h1 className="text-xl font-black">Багшийн бүртгэл</h1>
          <p className="text-xs text-on-surface-muted mt-1">12Д анги — багшийн хэсэг</p>
        </div>

        {valid === null ? (
          <div className="flex justify-center py-10">
            <Loader2 className="animate-spin text-on-surface-muted" />
          </div>
        ) : !valid ? (
          <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.05] p-5 text-center">
            <p className="font-bold text-sm">Урилгын холбоос хүчингүй</p>
            <p className="text-xs text-on-surface-muted mt-1">
              Холбоосын хугацаа дууссан эсвэл ашиглагдсан байна. Шинэ холбоос авна уу.
            </p>
            <a href="/teacher/login" className="inline-block mt-4 text-xs font-bold text-amber-500">
              Бүртгэлтэй бол нэвтрэх →
            </a>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="rounded-3xl border border-border-subtle bg-surface-elevated p-5 space-y-3"
          >
            <label className="block">
              <span className="text-[11px] font-bold text-on-surface-muted">Бүтэн нэр</span>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                maxLength={100}
                autoComplete="name"
                placeholder="Овог Нэр"
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-on-surface-muted">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                placeholder="bagsh@example.com"
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-on-surface-muted">
                Нууц үг (дор хаяж {MIN_PASSWORD_LEN} тэмдэгт)
              </span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-on-surface-muted">Нууц үг давтах</span>
              <input
                type="password"
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                autoComplete="new-password"
                className={`${inputCls} mt-1`}
              />
            </label>

            {error && <p className="text-xs text-red-500">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-xl py-3 font-black text-sm bg-gradient-to-r from-amber-400 to-orange-500 text-white disabled:opacity-60 active:scale-[0.98] transition-all"
            >
              {loading ? <Loader2 size={16} className="animate-spin" /> : "Бүртгүүлэх"}
            </button>
            <p className="text-[10px] text-on-surface-muted text-center">
              Дараа нь /teacher/login хуудсаар энэ email, нууц үгээр нэвтэрнэ.
            </p>
          </form>
        )}
      </div>
    </div>
  );
}

export default function TeacherJoinPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-surface" />}>
      <JoinForm />
    </Suspense>
  );
}
