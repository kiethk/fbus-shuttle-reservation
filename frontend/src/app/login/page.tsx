"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  User,
} from "lucide-react";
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
      title="Đăng nhập"
      footer={
        <>
          Chưa có tài khoản?{" "}
          <Link
            href="/register"
            className="ml-1 font-semibold text-[#F37021] hover:text-[#DC5F14] hover:underline"
          >
            Đăng ký xác thực OTP →
          </Link>
        </>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="login-identifier"
            className="block text-[13px] font-semibold text-slate-700"
          >
            MSSV hoặc Email FPT <span className="text-[#F37021]">*</span>
          </label>
          <div className="relative rounded-lg">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <User className="h-4 w-4" aria-hidden="true" />
            </div>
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
              placeholder="SE180001 hoặc fpt.edu.vn"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="h-[44px] w-full rounded-[8px] border border-[#CBD5E1] bg-white pr-3.5 pl-10 text-[14px] font-medium text-[#0F172A] transition outline-none placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:border-[#F37021] focus:ring-2 focus:ring-[#F37021]/20"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="login-password"
            className="block text-[13px] font-semibold text-slate-700"
          >
            Mật khẩu <span className="text-[#F37021]">*</span>
          </label>
          <div className="relative rounded-lg">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-400">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              enterKeyHint="done"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-[44px] w-full rounded-[8px] border border-[#CBD5E1] bg-white pr-11 pl-10 text-[14px] font-medium text-[#0F172A] transition outline-none placeholder:font-normal placeholder:text-slate-400 hover:border-slate-400 focus:border-[#F37021] focus:ring-2 focus:ring-[#F37021]/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-400 transition hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-[#F37021]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-2 inline-flex h-[44px] w-full items-center justify-center gap-2 rounded-[8px] bg-[#F37021] px-4 font-[family-name:var(--font-ui)] text-[14px] font-semibold text-white shadow-sm shadow-[#F37021]/30 transition hover:bg-[#DC5F14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60"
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
