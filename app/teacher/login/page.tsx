"use client";

import { useState, type FormEvent } from "react";
import { GraduationCap, Loader2, Eye, EyeOff } from "lucide-react";

export default function TeacherLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) return setError("Email, нууц үгээ оруулна уу.");
    setLoading(true);
    try {
      const res = await fetch("/api/teacher/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "Нэвтрэхэд алдаа гарлаа.");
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
          <h1 className="text-xl font-black">Багшийн нэвтрэх хэсэг</h1>
          <p className="text-xs text-on-surface-muted mt-1">12Д анги</p>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-3xl border border-border-subtle bg-surface-elevated p-5 space-y-3"
        >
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
            <span className="text-[11px] font-bold text-on-surface-muted">Нууц үг</span>
            <div className="relative mt-1">
              <input
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                className={`${inputCls} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-on-surface-muted hover:text-on-surface"
                aria-label={show ? "Нууц үг нуух" : "Нууц үг харах"}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 rounded-xl py-3 font-black text-sm bg-gradient-to-r from-amber-400 to-orange-500 text-white disabled:opacity-60 active:scale-[0.98] transition-all"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : "Нэвтрэх"}
          </button>
        </form>

        <p className="text-[11px] text-on-surface-muted text-center mt-4">
          Бүртгэлгүй бол ангийн админаас урилгын холбоос авна уу.
        </p>
      </div>
    </div>
  );
}
