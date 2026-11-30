"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, AuthUser, saveSession } from "@/lib/api";

type Tab = "LOGIN" | "REGISTER";

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("LOGIN");

  // Login state
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register state (Student + OTP)
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function switchTab(next: Tab) {
    setTab(next);
    setError("");
    setOtpSent(false);
    setOtp("");
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        redirectUrl: string;
      }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ identifier, password: loginPassword }),
      });
      saveSession(res.token, res.user);
      router.replace(res.redirectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!/^[A-Za-z]{2}\d{6}$/.test(studentId.trim())) {
      setError("MSSV phải gồm 2 chữ + 6 số (vd: CE180001)");
      return;
    }
    if (!/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email.trim())) {
      setError("Email không hợp lệ");
      return;
    }
    if (fullName.trim().length < 2 || fullName.trim().length > 100) {
      setError("Họ tên phải từ 2 đến 100 ký tự");
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        message: string;
        maskedEmail: string;
      }>("/api/auth/register/request-otp", {
        method: "POST",
        body: JSON.stringify({
          studentId,
          email,
          fullName,
          password: regPassword,
        }),
      });
      setOtpSent(true);
      setMaskedEmail(res.maskedEmail);
      setCooldown(60);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gửi OTP thất bại");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        redirectUrl: string;
      }>("/api/auth/register/verify-otp", {
        method: "POST",
        body: JSON.stringify({ studentId, otp }),
      });
      saveSession(res.token, res.user);
      router.replace(res.redirectUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xác thực OTP thất bại");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold">F-BUS Shuttle Reservation</h1>
        <p className="mt-1 text-sm text-slate-500">
          {tab === "LOGIN"
            ? "Đăng nhập bằng MSSV / Email và mật khẩu"
            : "Đăng ký tài khoản Sinh viên (xác thực Email OTP)"}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => switchTab("LOGIN")}
            className={`rounded-md py-2 ${tab === "LOGIN" ? "bg-white shadow-sm" : "text-slate-600"}`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => switchTab("REGISTER")}
            className={`rounded-md py-2 ${tab === "REGISTER" ? "bg-white shadow-sm" : "text-slate-600"}`}
          >
            Đăng ký (SV)
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {tab === "LOGIN" ? (
          <form onSubmit={handleLogin} className="mt-4 space-y-3">
            <div>
              <label className="block text-sm font-medium">MSSV hoặc Email</label>
              <input
                type="text"
                required
                placeholder="SE180001 hoặc admin@fpt.edu.vn"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium">Mật khẩu</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {loading ? "Đang đăng nhập..." : "Đăng nhập"}
            </button>
          </form>
        ) : !otpSent ? (
          <form onSubmit={handleRegisterRequestOtp} className="mt-4 space-y-3">
            <div>
              <label className="block text-sm font-medium">MSSV</label>
              <input
                type="text"
                required
                placeholder="CE180001 hoặc SE180001"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium">Email</label>
              <input
                type="email"
                required
                placeholder="se180001@fpt.edu.vn"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium">Họ và tên</label>
              <input
                type="text"
                required
                placeholder="Nguyễn Văn An"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium">Mật khẩu (tối thiểu 6 ký tự)</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {loading ? "Đang gửi OTP..." : "Gửi mã OTP xác thực"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterVerifyOtp} className="mt-4 space-y-3">
            <p className="text-sm text-slate-600">
              Mã OTP 6 số đã gửi tới <span className="font-semibold">{maskedEmail}</span>
            </p>
            <div>
              <label className="block text-sm font-medium">Mã OTP</label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tracking-widest"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              {loading ? "Đang xác thực..." : "Xác nhận & Tạo tài khoản"}
            </button>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <button type="button" onClick={() => setOtpSent(false)} className="underline">
                Sửa thông tin
              </button>
              <button
                type="button"
                disabled={cooldown > 0 || loading}
                onClick={handleRegisterRequestOtp}
                className="underline disabled:no-underline disabled:opacity-50"
              >
                {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại OTP"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
