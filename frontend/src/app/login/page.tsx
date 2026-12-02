"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { AuthCardShell } from "@/components/auth/AuthCardShell";
import { apiFetch, AuthUser, saveSession } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier) {
      setError("Vui lòng nhập MSSV hoặc Email.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        redirectUrl: string;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier: trimmedIdentifier, password }),
      });
      saveSession(res.token, res.user);
      router.replace(res.redirectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCardShell
      title="Đăng nhập tài khoản"
      subtitle="Sử dụng MSSV hoặc Email đã đăng ký với F-BUS Portal"
      footer={
        <>
          Sinh viên mới chưa có tài khoản?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#F37021] hover:text-[#DC5F14] hover:underline"
          >
            Đăng ký tài khoản SV
          </Link>
        </>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div>
          <label
            htmlFor="login-identifier"
            className="mb-1.5 block font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-700"
          >
            MSSV hoặc Email
          </label>
          <input
            id="login-identifier"
            name="username"
            type="text"
            required
            autoComplete="username"
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            enterKeyHint="next"
            placeholder="SE180001 hoặc student@fpt.edu.vn"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#0F172A] transition outline-none placeholder:text-slate-400 focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/15"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-700"
          >
            Mật khẩu
          </label>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              enterKeyHint="done"
              placeholder="Nhập mật khẩu"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-12 pl-3.5 text-sm font-medium text-[#0F172A] transition outline-none placeholder:text-slate-400 focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/15"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 transition hover:text-[#0F172A]"
            >
              {showPassword ? (
                <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" />
              ) : (
                <Eye className="h-[18px] w-[18px]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F37021] px-4 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Đang đăng nhập...</span>
            </>
          ) : (
            <>
              <span>Đăng nhập</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>
      </form>
    </AuthCardShell>
  );
}
