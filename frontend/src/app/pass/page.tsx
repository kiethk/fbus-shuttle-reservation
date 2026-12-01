"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Layers,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wifi,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { apiFetch, AuthUser, sessionCache } from "@/lib/api";
import { formatDateVN, formatVnd } from "@/lib/format";

interface PassMeResponse {
  hasPass: boolean;
  validFrom: string | null;
  validUntil: string | null;
  daysLeft: number;
  pendingOrder: number | null;
}

interface CheckoutResponse {
  orderCode: number;
  amount: number;
  checkoutUrl: string;
  qrCode: string;
  mockMode: boolean;
}

interface PassStatusResponse {
  orderCode: number;
  status: string;
  validUntil: string | null;
}

export default function PassPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(() => sessionCache.user);
  const [passMe, setPassMe] = useState<PassMeResponse | null>(() => sessionCache.pass);
  const [checkout, setCheckout] = useState<CheckoutResponse | null>(null);
  const [paidOrder, setPaidOrder] = useState<PassStatusResponse | null>(null);

  const [loadingPage, setLoadingPage] = useState<boolean>(() => !sessionCache.pass);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [mockPaying, setMockPaying] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadPass = useCallback(async () => {
    const res = await apiFetch<PassMeResponse>("/api/passes/me");
    sessionCache.pass = res;
    setPassMe(res);
  }, []);

  const checkOrderStatus = useCallback(
    async (orderCode: number, silent = false) => {
      if (!silent) {
        setError("");
        setNotice("");
        setCheckingStatus(true);
      }
      try {
        const res = await apiFetch<PassStatusResponse>(`/api/passes/status/${orderCode}`);
        if (res.status === "PAID") {
          setPaidOrder(res);
          setCheckout(null);
          setNotice("");
          await loadPass();
          window.dispatchEvent(new Event("fbus:pass-updated"));
        } else if (res.status === "CANCELLED") {
          setCheckout(null);
          setNotice("Giao dịch đã bị hủy hoặc hết hạn — bạn có thể tạo mã QR mới.");
          await loadPass();
        } else if (!silent) {
          setNotice(
            `Đơn #${orderCode} hiện vẫn chưa nhận được thanh toán trên PayOS. Nếu chưa chuyển khoản, hãy bấm "Tạo QR mới" để thanh toán lại.`,
          );
        }
      } catch (err) {
        if (!silent) {
          setError(err instanceof Error ? err.message : "Không kiểm tra được trạng thái đơn");
        }
      } finally {
        if (!silent) setCheckingStatus(false);
      }
    },
    [loadPass],
  );

  useEffect(() => {
    apiFetch<AuthUser>("/api/auth/me")
      .then((u) => {
        if (u.role !== "STUDENT") {
          router.replace(u.role === "ADMIN" ? "/admin" : "/coordinator");
          return;
        }
        sessionCache.user = u;
        setUser(u);
        return loadPass()
          .then(() => {
            const params = new URLSearchParams(window.location.search);
            const status = params.get("status");
            const rawOrder = params.get("orderCode");
            if (rawOrder && /^\d+$/.test(rawOrder)) {
              checkOrderStatus(Number(rawOrder));
            } else if (status === "cancelled") {
              setNotice("Giao dịch thanh toán đã bị hủy. Bạn có thể tạo lại mã QR bất cứ lúc nào.");
            }
            if (status || rawOrder) {
              window.history.replaceState({}, "", "/pass");
            }
          })
          .catch((err) => {
            setError(err instanceof Error ? err.message : "Không tải được thông tin thẻ tháng");
          });
      })
      .catch(() => router.replace("/login"))
      .finally(() => setLoadingPage(false));
  }, [router, loadPass, checkOrderStatus]);

  // Automatic 3-second polling while awaiting PayOS payment
  useEffect(() => {
    if (!checkout) return;
    const timer = setInterval(() => {
      checkOrderStatus(checkout.orderCode, true);
    }, 3000);
    return () => clearInterval(timer);
  }, [checkout, checkOrderStatus]);

  async function handleCheckout() {
    setError("");
    setNotice("");
    setPaidOrder(null);
    setCheckingOut(true);
    try {
      const res = await apiFetch<CheckoutResponse>("/api/passes/checkout", {
        method: "POST",
      });
      setCheckout(res);
      await loadPass();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo giao dịch PayOS");
    } finally {
      setCheckingOut(false);
    }
  }

  async function handleMockPay() {
    if (!checkout) return;
    setError("");
    setNotice("");
    setMockPaying(true);
    try {
      const res = await apiFetch<PassStatusResponse>(`/api/passes/mock-pay/${checkout.orderCode}`, {
        method: "POST",
      });
      if (res.status === "PAID") {
        setPaidOrder(res);
        setCheckout(null);
        await loadPass();
        window.dispatchEvent(new Event("fbus:pass-updated"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Giả lập thanh toán thất bại");
    } finally {
      setMockPaying(false);
    }
  }

  if (!user || loadingPage) {
    return (
      <main className="fbus-ambient-bg flex min-h-screen items-center justify-center p-6">
        <div className="liquid-glass rounded-2xl px-6 py-4 text-sm font-medium text-slate-600">
          Đang tải thông tin thẻ tháng...
        </div>
      </main>
    );
  }

  return (
    <AppShell
      user={user}
      breadcrumb="Thẻ tháng PayOS"
      title="Thanh toán vé tháng điện tử Campus"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Hero Title Row */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-orange-100/80 px-3 py-1 text-[11px] font-bold text-[#F37021]">
              <span className="uppercase">F-BUS Transit Campus</span>
              <span className="text-orange-300">•</span>
              <span className="font-medium text-slate-600">Cổng thanh toán dịch vụ</span>
            </div>
            <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#0F172A]">
              Thẻ tháng Sinh viên
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Vé điện tử tuyến Campus · Tích hợp quét mã QR PayOS tự động
            </p>
          </div>

          <div className="liquid-glass inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>PayOS VietQR · Kích hoạt tức thì</span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/95 p-4 text-sm text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/95 p-4 text-sm text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left Column: Metallic F-BUS Pass + 3 Benefits + Renewal Box */}
          <div className="space-y-4 lg:col-span-5">
            {/* Metallic Dark Bronze-Navy Pass Card */}
            <section className="fbus-pass-card relative overflow-hidden rounded-3xl p-6 text-white shadow-2xl">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wider uppercase">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#F37021]" aria-hidden="true" />
                  F-BUS PASS
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-wider uppercase ${
                    passMe?.hasPass
                      ? "border-emerald-400/35 bg-emerald-500/20 text-emerald-300"
                      : "border-amber-400/35 bg-amber-500/20 text-amber-300"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                  {passMe?.hasPass ? "Đang hiệu lực" : "Chưa kích hoạt"}
                </span>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {/* Metallic EMV-style visual chip */}
                  <div className="flex h-8 w-11 items-center justify-center rounded-lg border border-amber-200/40 bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 shadow-inner">
                    <div className="h-4 w-6 rounded-xs border border-amber-800/30" />
                  </div>
                  <Wifi className="h-4.5 w-4.5 rotate-90 text-white/60" aria-hidden="true" />
                </div>
                <span className="font-display text-xs font-bold tracking-widest text-white/65 uppercase">
                  FPT Campus
                </span>
              </div>

              <div className="mt-6">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Họ &amp; Tên sinh viên
                </p>
                <div className="mt-0.5 flex items-baseline justify-between gap-2">
                  <p className="truncate font-display text-xl font-bold text-white">
                    {user.fullName}
                  </p>
                  <p className="shrink-0 font-mono text-sm font-bold text-[#F37021]">
                    {user.studentId || user.email}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-end justify-between border-t border-white/10 pt-4 text-xs">
                <div>
                  <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Thời hạn còn lại
                  </p>
                  <p className="mt-0.5 font-display text-base font-bold text-emerald-400">
                    {passMe?.hasPass ? `${passMe.daysLeft} ngày hiệu lực` : "0 ngày"}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Kỳ hạn
                  </p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-white/90">
                    {passMe?.hasPass && passMe.validFrom && passMe.validUntil
                      ? `${formatDateVN(passMe.validFrom)} → ${formatDateVN(passMe.validUntil)}`
                      : "30 ngày từ khi mua"}
                  </p>
                </div>
              </div>
            </section>

            {/* Renewal Action Glass Card */}
            <section className="liquid-glass rounded-3xl p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {passMe?.hasPass ? "Gói gia hạn tiếp theo (+30 ngày)" : "Gói thẻ tháng sinh viên"}
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
                    50.000 ₫{" "}
                    <span className="text-xs font-medium text-slate-500">/ 30 ngày</span>
                  </p>
                </div>
                <span className="rounded-full bg-orange-100 px-2.5 py-1 text-[11px] font-bold text-[#F37021]">
                  Ưu đãi SV FPT
                </span>
              </div>

              <button
                type="button"
                disabled={checkingOut}
                onClick={handleCheckout}
                className="liquid-glass-orange liquid-shine mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-sm font-bold text-white transition hover:brightness-105 disabled:opacity-60"
              >
                {checkingOut ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Đang tạo mã QR PayOS...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {passMe?.hasPass ? "Gia hạn thẻ tháng ngay" : "Mua thẻ tháng ngay"}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </section>
          </div>

          {/* Right Column: White-Glass PayOS QR Card */}
          <section className="liquid-glass rounded-3xl p-6 sm:p-7 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 text-white shadow-xs">
                  <Layers className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">
                    Thanh toán PayOS QR
                  </h3>
                  <p className="text-xs text-slate-500">
                    VietQR · Napas247 · Ngân hàng nội địa · MoMo
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Bảo mật 100%
              </span>
            </div>

            {paidOrder ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
                </span>
                <h4 className="mt-4 font-display text-xl font-bold text-[#0F172A]">
                  Thanh toán thành công!
                </h4>
                <p className="mt-1.5 max-w-sm text-sm text-slate-600">
                  Đơn hàng <span className="font-mono font-bold">#{paidOrder.orderCode}</span> đã
                  được xác nhận.
                  {paidOrder.validUntil && ` Hiệu lực đến ${formatDateVN(paidOrder.validUntil)}.`}
                </p>
                <Link
                  href="/trips"
                  className="liquid-glass-orange mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white"
                >
                  <span>Đặt chuyến ngay</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : checkout ? (
              <div className="mt-5 space-y-5">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">Số tiền thanh toán</p>
                    <p className="font-display text-3xl font-extrabold text-[#F37021]">
                      {formatVnd(checkout.amount)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Mã đơn PayOS</p>
                    <p className="font-mono text-sm font-bold text-slate-700">
                      #{checkout.orderCode}
                    </p>
                  </div>
                </div>

                {/* Centered QR with 4 Orange Corner Brackets */}
                <div className="flex flex-col items-center py-2">
                  <div className="relative rounded-3xl border border-slate-100 bg-white p-7 shadow-md">
                    <span
                      className="absolute top-3 left-3 h-4 w-4 rounded-tl-lg border-t-2 border-l-2 border-[#F37021]"
                      aria-hidden="true"
                    />
                    <span
                      className="absolute top-3 right-3 h-4 w-4 rounded-tr-lg border-t-2 border-r-2 border-[#F37021]"
                      aria-hidden="true"
                    />
                    <span
                      className="absolute bottom-3 left-3 h-4 w-4 rounded-bl-lg border-b-2 border-l-2 border-[#F37021]"
                      aria-hidden="true"
                    />
                    <span
                      className="absolute right-3 bottom-3 h-4 w-4 rounded-br-lg border-r-2 border-b-2 border-[#F37021]"
                      aria-hidden="true"
                    />
                    <div className="relative overflow-hidden rounded-xl bg-white p-1.5">
                      <QRCodeSVG value={checkout.qrCode} size={210} level="M" />
                      <div
                        className="animate-scan pointer-events-none absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#F37021]/80 to-transparent"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-orange-200/80 bg-orange-50/90 px-4 py-1.5 text-xs font-semibold text-amber-900">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#F37021]" aria-hidden="true" />
                    <span>Tự động kiểm tra giao dịch mỗi 3s</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {checkout.checkoutUrl && (
                    <a
                      href={checkout.checkoutUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#0F172A] px-5 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-slate-800"
                    >
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                      <span>Mở trong App Ngân hàng / MoMo</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={checkingStatus}
                    onClick={() => checkOrderStatus(checkout.orderCode)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${checkingStatus ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    <span>Kiểm tra</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCheckout(null)}
                    className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50"
                  >
                    Đóng
                  </button>
                </div>

                {checkout.mockMode && (
                  <button
                    type="button"
                    disabled={mockPaying}
                    onClick={handleMockPay}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {mockPaying
                        ? "Đang giả lập..."
                        : "Giả lập thanh toán thành công (PayOS Sandbox/Mock)"}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200/80 bg-white/60 px-6 py-12 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <QrCode className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <p className="mt-4 font-display text-base font-bold text-[#0F172A]">
                    Chưa có mã QR thanh toán
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-500">
                    Bấm &ldquo;{passMe?.hasPass ? "Gia hạn thẻ tháng ngay" : "Mua thẻ tháng ngay"}
                    &rdquo; để tạo mã VietQR.
                  </p>
                </div>

                {passMe?.pendingOrder && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/85 px-4 py-3 text-xs text-amber-900">
                    <div>
                      <span className="font-medium">Đơn chưa thanh toán </span>
                      <strong className="font-mono">#{passMe.pendingOrder}</strong>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={checkingStatus}
                        onClick={() => checkOrderStatus(passMe.pendingOrder!)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-white px-3.5 py-1.5 font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                      >
                        {checkingStatus && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        )}
                        <span>
                          {checkingStatus ? "Đang kiểm tra..." : "Kiểm tra thanh toán"}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={checkingOut}
                        onClick={handleCheckout}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#0F172A] px-3.5 py-1.5 font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                      >
                        {checkingOut && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        )}
                        <span>{checkingOut ? "Đang tạo..." : "Tạo QR mới"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
