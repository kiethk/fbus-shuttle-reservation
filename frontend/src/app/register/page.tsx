"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
} from "lucide-react";
import { AuthCardShell } from "@/components/auth/AuthCardShell";
import { OtpInput } from "@/components/auth/OtpInput";
import { ApiError, apiFetch, AuthUser, saveSession } from "@/lib/api";

const STUDENT_ID_REGEX = /^[A-Za-z]{2}\d{6}$/;
const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const FULL_NAME_REGEX = /^[\p{L}\s'.-]+$/u;

export default function RegisterPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(1);

  const [studentId, setStudentId] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otp, setOtp] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function validateStepOne(): string | null {
    const sid = studentId.trim();
    const em = email.trim();
    const fn = fullName.trim();

    if (!STUDENT_ID_REGEX.test(sid)) {
      return "MSSV phải gồm 2 chữ + 6 số (vd: CE180001).";
    }
    if (!EMAIL_REGEX.test(em) || em.length > 255) {
      return "Email không hợp lệ.";
    }
    if (fn.length < 2 || fn.length > 100) {
      return "Họ tên phải từ 2 đến 100 ký tự.";
    }
    if (!FULL_NAME_REGEX.test(fn)) {
      return "Họ tên chỉ được chứa chữ cái và khoảng trắng.";
    }
    if (password.length < 6 || password.length > 100) {
      return "Mật khẩu phải từ 6 ký tự trở lên.";
    }
    return null;
  }

  async function requestOtp(isResend = false) {
    setError("");
    setNotice("");

    const validationError = validateStepOne();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; maskedEmail: string }>(
        "/api/auth/register/request-otp",
        {
          method: "POST",
          body: JSON.stringify({
            studentId: studentId.trim().toUpperCase(),
            email: email.trim(),
            fullName: fullName.trim(),
            password,
          }),
        },
      );
      setMaskedEmail(res.maskedEmail);
      setCooldown(60);
      setStep(2);
      if (isResend) {
        setOtp("");
        setNotice("Đã gửi lại mã OTP mới tới email của bạn.");
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 429) {
        setCooldown((prev) => (prev > 0 ? prev : 60));
      }
      setError(err instanceof Error ? err.message : "Gửi mã OTP thất bại");
    } finally {
      setLoading(false);
    }
  }

  async function handleStepOneSubmit(e: React.FormEvent) {
    e.preventDefault();
    await requestOtp(false);
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError("Mã OTP phải gồm đúng 6 chữ số.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        redirectUrl: string;
      }>("/api/auth/register/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          studentId: studentId.trim().toUpperCase(),
          otp: cleanOtp,
        }),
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
    <AuthCardShell
      title={step === 1 ? "Đăng ký tài khoản SV" : "Xác thực Email OTP"}
      subtitle={
        step === 1
          ? "Bước 1/2 · Khóa danh tính 1 MSSV ↔ 1 Email để đặt chuyến"
          : "Bước 2/2 · Nhập mã xác thực 6 chữ số đã gửi về email"
      }
      footer={
        <>
          Đã có tài khoản F-BUS?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#F37021] hover:text-[#DC5F14] hover:underline"
          >
            Đăng nhập ngay
          </Link>
        </>
      }
    >
      {/* 2-step indicator */}
      <div className="mb-5 flex items-center gap-2" aria-label="Tiến độ đăng ký">
        <div
          className={`h-1.5 flex-1 rounded-full transition-colors ${
            step >= 1 ? "bg-[#F37021]" : "bg-slate-200"
          }`}
        />
        <div
          className={`h-1.5 flex-1 rounded-full transition-colors ${
            step >= 2 ? "bg-[#F37021]" : "bg-slate-200"
          }`}
        />
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs leading-relaxed text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {step === 1 ? (
        <form onSubmit={handleStepOneSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="reg-student-id"
              className="mb-1.5 block font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-700"
            >
              Mã số sinh viên (MSSV)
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
              placeholder="SE180001"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value.toUpperCase())}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-sm font-semibold text-[#0F172A] transition outline-none placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/15"
            />
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="mb-1.5 block font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-700"
            >
              Email nhận mã OTP
            </label>
            <input
              id="reg-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="se180001@fpt.edu.vn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#0F172A] transition outline-none placeholder:text-slate-400 focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/15"
            />
          </div>

          <div>
            <label
              htmlFor="reg-full-name"
              className="mb-1.5 block font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-700"
            >
              Họ và tên
            </label>
            <input
              id="reg-full-name"
              name="fullName"
              type="text"
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              enterKeyHint="next"
              placeholder="Nguyễn Văn An"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#0F172A] transition outline-none placeholder:text-slate-400 focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/15"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="mb-1.5 block font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-700"
            >
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <div className="relative">
              <input
                id="reg-password"
                name="new-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                maxLength={100}
                autoComplete="new-password"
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
            disabled={loading || cooldown > 0}
            className="mt-2 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F37021] px-4 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang gửi mã OTP...</span>
              </>
            ) : cooldown > 0 ? (
              <span className="font-mono">Chờ gửi lại OTP sau {cooldown}s</span>
            ) : (
              <>
                <span>Tiếp tục &amp; Gửi OTP</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifyOtp} className="space-y-5">
          <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs text-slate-600">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#F37021]">
              <Mail className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="space-y-0.5">
              <p className="font-semibold text-[#0F172A]">
                Mã xác thực 6 số đã được gửi
              </p>
              <p>
                Kiểm tra hộp thư{" "}
                <strong className="font-mono text-[#0F172A]">
                  {maskedEmail || email}
                </strong>{" "}
                cho MSSV{" "}
                <strong className="font-mono text-[#0F172A]">
                  {studentId.trim().toUpperCase()}
                </strong>
                .
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="register-otp-0"
              className="block font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-700"
            >
              Nhập mã OTP (6 chữ số)
            </label>
            <OtpInput
              idPrefix="register-otp"
              value={otp}
              onChange={setOtp}
              disabled={loading}
            />
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F37021] px-4 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] disabled:cursor-not-allowed disabled:opacity-60"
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

          <div className="flex items-center justify-between gap-2 pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setError("");
                setNotice("");
              }}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-[#0F172A]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sửa thông tin</span>
            </button>

            <button
              type="button"
              disabled={cooldown > 0 || loading}
              onClick={() => void requestOtp(true)}
              className="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-[#F37021] transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:text-slate-400 disabled:hover:bg-transparent"
            >
              {cooldown > 0 ? (
                <span className="font-mono">Gửi lại sau {cooldown}s</span>
              ) : (
                "Gửi lại mã OTP"
              )}
            </button>
          </div>
        </form>
      )}
    </AuthCardShell>
  );
}
