"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Bus,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { apiFetch, AuthUser, saveSession } from "@/lib/api";

type Tab = "LOGIN" | "REGISTER";

export default function LoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("LOGIN");

  // Login state
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Register state (Student + OTP)
  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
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
    <main className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#0f172a]">
      {/* Full-bleed Cinematic Bus Background */}
      <img
        src="/images/fbus-hero.jpg"
        alt="Xe buýt F-BUS FPT University"
        className="pointer-events-none fixed inset-0 h-full w-full object-cover object-center"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-gradient-to-r from-black/65 via-black/30 to-black/50"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/35"
        aria-hidden="true"
      />

      {/* Content Layer */}
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1380px] flex-col items-center justify-center gap-8 px-5 py-7 sm:px-10 sm:py-10 lg:flex-row lg:items-stretch lg:justify-between lg:px-16 lg:py-14">
          {/* Right Column Form placed first in DOM on mobile so keyboard won't hide CTA */}
          <section className="order-1 w-full shrink-0 lg:order-2 lg:w-[440px] lg:self-center">
            <div className="relative overflow-hidden rounded-[32px] border border-white/40 bg-white/20 p-6 text-white shadow-[0_25px_60px_rgba(0,0,0,0.45)] backdrop-blur-2xl sm:p-8">
              <div
                className="pointer-events-none absolute -top-12 left-1/2 h-14 w-48 -translate-x-1/2 bg-[#F37021]/35 blur-2xl"
                aria-hidden="true"
              />

              {/* Compact Mobile Brand */}
              <div className="mb-4 flex items-center gap-2.5 lg:hidden">
                <span className="liquid-glass-orange flex h-9 w-9 items-center justify-center rounded-xl text-white">
                  <Bus className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
                <span className="font-display text-lg font-extrabold tracking-wider text-white">
                  F-BUS
                </span>
                <span className="rounded-full border border-white/30 bg-[#F37021]/85 px-2 py-0.5 text-[10px] font-bold tracking-widest uppercase">
                  Transit
                </span>
              </div>

              <div className="mb-5">
                <h2 className="font-display text-2xl font-bold tracking-tight text-white drop-shadow-xs">
                  {tab === "LOGIN"
                    ? "Đăng nhập tài khoản"
                    : otpSent
                      ? "Xác thực Email OTP"
                      : "Đăng ký tài khoản SV"}
                </h2>
                <p className="mt-1 text-xs text-white/85">
                  {tab === "LOGIN"
                    ? "Chào mừng bạn trở lại với F-BUS Portal"
                    : otpSent
                      ? "Nhập mã OTP 6 chữ số vừa gửi qua Gmail"
                      : "Khóa danh tính 1 MSSV ↔ 1 Email để đặt chuyến"}
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-4 flex items-start gap-2 rounded-xl border border-rose-300/60 bg-rose-950/65 p-3 text-xs text-rose-100 backdrop-blur-md"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {tab === "LOGIN" ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-identifier"
                      className="mb-1.5 block text-xs font-semibold text-white/95 drop-shadow-xs"
                    >
                      Mã sinh viên hoặc Email FPT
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
                      className="w-full rounded-xl border border-white/70 bg-white/95 px-4 py-3 text-sm font-medium text-slate-900 shadow-inner transition placeholder:text-slate-400 hover:bg-white focus:bg-white focus:ring-2 focus:ring-[#F37021] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-1.5 block text-xs font-semibold text-white/95 drop-shadow-xs"
                    >
                      Mật khẩu
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        name="password"
                        type={showLoginPassword ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        enterKeyHint="done"
                        placeholder="••••••••••"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        className="w-full rounded-xl border border-white/70 bg-white/95 py-3 pr-11 pl-4 text-sm font-medium text-slate-900 shadow-inner transition placeholder:text-slate-400 hover:bg-white focus:bg-white focus:ring-2 focus:ring-[#F37021] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((s) => !s)}
                        aria-label={showLoginPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-500 transition hover:text-slate-800"
                      >
                        {showLoginPassword ? (
                          <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4.5 w-4.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="liquid-glass-orange liquid-shine mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-bold tracking-wide text-white uppercase transition hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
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
              ) : !otpSent ? (
                <form onSubmit={handleRegisterRequestOtp} className="space-y-3">
                  <div>
                    <label
                      htmlFor="reg-student-id"
                      className="mb-1 block text-xs font-semibold text-white/95"
                    >
                      MSSV
                    </label>
                    <input
                      id="reg-student-id"
                      name="studentId"
                      type="text"
                      required
                      spellCheck={false}
                      autoCapitalize="characters"
                      autoCorrect="off"
                      enterKeyHint="next"
                      placeholder="CE180001 hoặc SE180001"
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      className="w-full rounded-xl border border-white/70 bg-white/95 px-4 py-2.5 text-sm font-medium text-slate-900 shadow-inner placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-[#F37021] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="mb-1 block text-xs font-semibold text-white/95"
                    >
                      Email xác thực OTP
                    </label>
                    <input
                      id="reg-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="username"
                      spellCheck={false}
                      enterKeyHint="next"
                      placeholder="se180001@fpt.edu.vn"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-white/70 bg-white/95 px-4 py-2.5 text-sm font-medium text-slate-900 shadow-inner placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-[#F37021] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-full-name"
                      className="mb-1 block text-xs font-semibold text-white/95"
                    >
                      Họ và tên
                    </label>
                    <input
                      id="reg-full-name"
                      name="fullName"
                      type="text"
                      required
                      autoComplete="name"
                      enterKeyHint="next"
                      placeholder="Nguyễn Văn An"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-xl border border-white/70 bg-white/95 px-4 py-2.5 text-sm font-medium text-slate-900 shadow-inner placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-[#F37021] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="mb-1 block text-xs font-semibold text-white/95"
                    >
                      Mật khẩu (tối thiểu 6 ký tự)
                    </label>
                    <div className="relative">
                      <input
                        id="reg-password"
                        name="new-password"
                        type={showRegPassword ? "text" : "password"}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        enterKeyHint="done"
                        placeholder="••••••••"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="w-full rounded-xl border border-white/70 bg-white/95 py-2.5 pr-11 pl-4 text-sm font-medium text-slate-900 shadow-inner placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-[#F37021] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword((s) => !s)}
                        aria-label={showRegPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        className="absolute inset-y-0 right-0 flex items-center px-3.5 text-slate-500 transition hover:text-slate-800"
                      >
                        {showRegPassword ? (
                          <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4.5 w-4.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="liquid-glass-orange liquid-shine mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold tracking-wide text-white uppercase transition hover:brightness-105 disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Đang gửi OTP...</span>
                      </>
                    ) : (
                      <span>Gửi mã OTP xác thực</span>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegisterVerifyOtp} className="space-y-4">
                  <div className="rounded-xl border border-white/25 bg-black/25 p-3 text-xs text-white/95">
                    Mã OTP 6 số đã gửi tới <span className="font-bold">{maskedEmail}</span>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-otp"
                      className="mb-1.5 block text-xs font-semibold text-white/95"
                    >
                      Mã OTP (6 chữ số)
                    </label>
                    <input
                      id="reg-otp"
                      name="otp"
                      type="text"
                      required
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      enterKeyHint="done"
                      maxLength={6}
                      placeholder="123456"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="w-full rounded-xl border border-white/70 bg-white/95 px-4 py-3 text-center font-mono text-base font-bold tracking-[0.35em] text-slate-900 shadow-inner placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-[#F37021] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="liquid-glass-orange liquid-shine inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold tracking-wide text-white uppercase transition hover:brightness-105 disabled:opacity-60"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>Đang xác thực...</span>
                      </>
                    ) : (
                      <span>Xác nhận &amp; Tạo tài khoản</span>
                    )}
                  </button>

                  <div className="flex items-center justify-between text-xs text-white/85">
                    <button
                      type="button"
                      onClick={() => setOtpSent(false)}
                      className="underline underline-offset-2 hover:text-white"
                    >
                      Sửa thông tin
                    </button>
                    <button
                      type="button"
                      disabled={cooldown > 0 || loading}
                      onClick={handleRegisterRequestOtp}
                      className="font-semibold text-orange-200 underline underline-offset-2 hover:text-white disabled:no-underline disabled:opacity-50"
                    >
                      {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại OTP"}
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-6 border-t border-white/20 pt-4 text-center text-xs text-white/85">
                {tab === "LOGIN" ? (
                  <>
                    Chưa có tài khoản?{" "}
                    <button
                      type="button"
                      onClick={() => switchTab("REGISTER")}
                      className="font-semibold text-white underline underline-offset-2 hover:text-orange-200"
                    >
                      Đăng ký ngay
                    </button>
                  </>
                ) : (
                  <>
                    Đã có tài khoản F-BUS?{" "}
                    <button
                      type="button"
                      onClick={() => switchTab("LOGIN")}
                      className="font-semibold text-white underline underline-offset-2 hover:text-orange-200"
                    >
                      Đăng nhập
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Left Column: Cinematic Hero Branding over the Bus Photo */}
          <section className="order-2 hidden max-w-xl flex-col justify-between text-white lg:order-1 lg:flex">
            {/* Top Brand Logo */}
            <div className="flex items-center gap-3">
              <div className="liquid-glass-orange flex h-11 w-11 items-center justify-center rounded-2xl text-white">
                <Bus className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="font-display text-2xl font-extrabold tracking-wider text-white drop-shadow-md">
                    F-BUS
                  </span>
                  <span className="rounded-full border border-white/30 bg-[#F37021]/85 px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-white uppercase">
                    Transit
                  </span>
                </div>
                <span className="text-[11px] font-medium tracking-widest text-white/80 uppercase drop-shadow">
                  FPT University Campus Link
                </span>
              </div>
            </div>

            {/* Center Heading & Slogan */}
            <div className="my-auto py-8">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white/95 shadow-sm backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-[#F37021]" aria-hidden="true" />
                <span>Tuyến buýt sinh viên chất lượng cao</span>
              </div>

              <h1 className="font-display text-5xl leading-[1.06] font-black tracking-tight text-white uppercase drop-shadow-[0_4px_18px_rgba(0,0,0,0.5)] xl:text-[56px]">
                DI CHUYỂN
                <br />
                <span className="bg-gradient-to-r from-white via-orange-100 to-[#ffdbcb] bg-clip-text text-transparent">
                  THÔNG MINH
                </span>
              </h1>

              <p className="mt-5 max-w-lg text-base leading-relaxed text-white/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)]">
                Hệ thống xe buýt sinh viên FPT University HCMC. Kết nối KTX ĐHQG và khuôn viên
                Sảnh Trống Đồng với trải nghiệm an toàn, đúng giờ và tiện lợi mỗi ngày.
              </p>
            </div>

            {/* Bottom Perks */}
            <div className="flex items-center gap-6 border-t border-white/15 pt-4 text-xs text-white/80">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4.5 w-4.5 text-[#ffb693]" aria-hidden="true" />
                <span>100% Đúng giờ</span>
              </div>
              <div className="flex items-center gap-2">
                <Wifi className="h-4.5 w-4.5 text-[#ffb693]" aria-hidden="true" />
                <span>Free Campus Wi-Fi</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="h-4.5 w-4.5 text-[#ffb693]" aria-hidden="true" />
                <span>KTX ↔ Campus Q.9</span>
              </div>
            </div>
          </section>
      </div>
    </main>
  );
}
