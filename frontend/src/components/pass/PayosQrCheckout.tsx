"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Ticket,
} from "lucide-react";
import { useCountdown } from "@/hooks/useCountdown";
import { ApiError, apiFetch } from "@/lib/api";
import { clearCheckoutSession, loadCheckoutSession } from "@/lib/checkoutStorage";
import { formatDateTimeVN, formatDateVN, formatVnd } from "@/lib/format";
import type {
  CheckoutPurpose,
  CheckoutSessionRecord,
  PassStatusResponse,
} from "@/types/student";

export function PayosQrCheckout({
  orderCode,
  purpose,
}: {
  orderCode: number;
  purpose: CheckoutPurpose;
}) {
  const [record, setRecord] = useState<CheckoutSessionRecord | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [statusData, setStatusData] = useState<PassStatusResponse | null>(null);
  const [terminalError, setTerminalError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [mockPaying, setMockPaying] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setRecord(loadCheckoutSession(orderCode));
    setTerminalError(false);
    setStatusData(null);
    setError("");
    setNotice("");
    setHydrated(true);
  }, [orderCode]);

  const effectivePurpose: CheckoutPurpose = record?.purpose ?? purpose;
  const isPaid = statusData?.status === "PAID";
  const isCancelled = statusData?.status === "CANCELLED";

  const countdown = useCountdown(record?.paymentExpiresAt);
  const isHoldExpired =
    effectivePurpose === "ticket" &&
    Boolean(record?.paymentExpiresAt) &&
    countdown.isExpired &&
    !isPaid;

  const checkStatus = useCallback(
    async (silent = false) => {
      if (!silent) {
        setError("");
        setNotice("");
        setChecking(true);
      }
      try {
        const res = await apiFetch<PassStatusResponse>(
          `/api/passes/status/${orderCode}`,
        );
        setStatusData(res);
        setTerminalError(false);
        if (res.status === "PAID") {
          clearCheckoutSession(orderCode);
          if (effectivePurpose === "pass") {
            window.dispatchEvent(new Event("fbus:pass-updated"));
          } else {
            window.dispatchEvent(new Event("fbus:wallet-updated"));
            window.dispatchEvent(new Event("fbus:notifications-updated"));
          }
        } else if (res.status === "CANCELLED") {
          clearCheckoutSession(orderCode);
          setNotice("Giao dịch đã bị hủy hoặc hết hạn. Bạn có thể quay lại tạo mã mới.");
        } else if (!silent) {
          setNotice(
            `Đơn #${orderCode} vẫn đang chờ thanh toán trên PayOS. Hệ thống sẽ tự động cập nhật ngay khi nhận chuyển khoản.`,
          );
        }
      } catch (err) {
        const isTerminal =
          err instanceof ApiError &&
          (err.status === 400 ||
            err.status === 403 ||
            err.status === 404 ||
            err.status === 410);
        if (isTerminal) {
          setTerminalError(true);
          setError(err.message);
        } else if (!silent) {
          setError(
            err instanceof Error ? err.message : "Không kiểm tra được trạng thái đơn hàng",
          );
        }
      } finally {
        if (!silent) setChecking(false);
      }
    },
    [orderCode, effectivePurpose],
  );

  // Wait for sessionStorage hydration before initial status check + 3-second polling
  useEffect(() => {
    if (!hydrated) return;
    void checkStatus(true);
  }, [hydrated, checkStatus]);

  useEffect(() => {
    if (!hydrated || isPaid || isCancelled || terminalError || isHoldExpired) return;
    const timer = setInterval(() => {
      void checkStatus(true);
    }, 3000);
    return () => clearInterval(timer);
  }, [hydrated, isPaid, isCancelled, terminalError, isHoldExpired, checkStatus]);

  async function handleMockPay() {
    if (isHoldExpired) return;
    setError("");
    setNotice("");
    setMockPaying(true);
    try {
      const res = await apiFetch<PassStatusResponse>(
        `/api/passes/mock-pay/${orderCode}`,
        { method: "POST" },
      );
      setStatusData(res);
      if (res.status === "PAID") {
        clearCheckoutSession(orderCode);
        if (effectivePurpose === "pass") {
          window.dispatchEvent(new Event("fbus:pass-updated"));
        } else {
          window.dispatchEvent(new Event("fbus:wallet-updated"));
          window.dispatchEvent(new Event("fbus:notifications-updated"));
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Giả lập thanh toán thất bại",
      );
    } finally {
      setMockPaying(false);
    }
  }

  const backHref = effectivePurpose === "ticket" ? "/my-tickets" : "/pass";
  const backLabel =
    effectivePurpose === "ticket" ? "Quay lại Vé của tôi" : "Quay lại chọn gói thẻ";

  const orderTitle =
    effectivePurpose === "ticket"
      ? `Thanh toán vé lượt${record?.ticketCode ? ` ${record.ticketCode}` : ""}`
      : record?.plan === "WEEKLY"
        ? "Gói Thẻ Tuần F-BUS (7 ngày)"
        : "Gói Thẻ Tháng F-BUS (30 ngày)";

  if (isPaid) {
    return (
      <section className="fbus-card-elevated mx-auto max-w-xl rounded-3xl p-8 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
        </span>

        <h2 className="mt-5 font-display text-2xl font-extrabold text-[#0F172A]">
          {effectivePurpose === "ticket"
            ? "Thanh toán vé lượt thành công!"
            : "Kích hoạt thẻ F-BUS thành công!"}
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Đơn hàng <strong className="font-mono text-[#0F172A]">#{orderCode}</strong> đã được
          xác nhận tự động qua PayOS.
          {effectivePurpose === "pass" && statusData?.validUntil && (
            <>
              {" "}
              Thẻ của bạn có hiệu lực đến{" "}
              <strong className="font-mono text-[#0F172A]">
                {formatDateVN(statusData.validUntil)}
              </strong>
              .
            </>
          )}
          {effectivePurpose === "ticket" && record?.ticketCode && (
            <>
              {" "}
              Vé <strong className="font-mono text-[#0F172A]">{record.ticketCode}</strong> đã
              chuyển sang trạng thái <strong>Đã có chỗ</strong>.
            </>
          )}
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          {effectivePurpose === "ticket" ? (
            <Link
              href="/my-tickets"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#F37021] px-6 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14]"
            >
              <Ticket className="h-4 w-4" aria-hidden="true" />
              <span>Mở Vé của tôi &amp; Mã QR</span>
            </Link>
          ) : (
            <Link
              href="/trips"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#F37021] px-6 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14]"
            >
              <span>Tra chuyến &amp; Đặt chỗ ngay</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
          <Link
            href={backHref}
            className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 font-[family-name:var(--font-ui)] text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            {backLabel}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-[family-name:var(--font-ui)] text-xs font-semibold text-emerald-700">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          PayOS VietQR · Đối soát tự động
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Left Column: Order Summary */}
        <section className="fbus-card space-y-5 rounded-3xl p-6 lg:col-span-5">
          <div>
            <span className="inline-flex rounded-full bg-orange-50 px-2.5 py-0.5 font-[family-name:var(--font-ui)] text-[11px] font-bold text-[#F37021]">
              {effectivePurpose === "ticket" ? "Vé lượt F-BUS" : "Gói thẻ sinh viên"}
            </span>
            <h2 className="mt-2 font-display text-xl font-extrabold text-[#0F172A]">
              {orderTitle}
            </h2>
            {record?.routeLabel && (
              <p className="mt-1 text-xs font-medium text-slate-600">
                {record.routeLabel}
                {record.departureTime ? ` · ${formatDateTimeVN(record.departureTime)}` : ""}
              </p>
            )}
          </div>

          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-[#F8FAFC] text-sm">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-slate-500">Mã đơn PayOS</span>
              <span className="font-mono font-bold text-[#0F172A]">#{orderCode}</span>
            </div>

            {record?.ticketCode && (
              <div className="flex items-center justify-between px-4 py-3">
                <span className="text-slate-500">Mã vé</span>
                <span className="font-mono font-bold text-[#0F172A]">{record.ticketCode}</span>
              </div>
            )}

            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-slate-500">Số tiền thanh toán</span>
              <span className="font-mono text-xl font-extrabold text-[#F37021]">
                {record ? formatVnd(record.amount) : effectivePurpose === "ticket" ? "7.000₫" : "Theo đơn PayOS"}
              </span>
            </div>
          </div>

          {record?.paymentExpiresAt && (
            <div
              className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs ${
                countdown.isExpired
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              <span className="flex items-center gap-2 font-semibold">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                {countdown.isExpired ? "Đã hết thời gian giữ chỗ" : "Thời gian giữ chỗ còn lại"}
              </span>
              <span className="font-mono text-sm font-extrabold">{countdown.formatted}</span>
            </div>
          )}

          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-600">
            <p className="font-semibold text-[#0F172A]">Hướng dẫn thanh toán nhanh</p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>Mở ứng dụng ngân hàng bất kỳ hoặc ví điện tử hỗ trợ VietQR.</li>
              <li>Quét mã QR bên cạnh và kiểm tra đúng số tiền, nội dung chuyển khoản.</li>
              <li>Giữ nguyên trang — hệ thống tự kiểm tra trạng thái mỗi 3 giây.</li>
            </ol>
          </div>
        </section>

        {/* Right Column: QR Panel */}
        <section className="fbus-card-elevated rounded-3xl p-6 sm:p-7 lg:col-span-7">
          {isCancelled || terminalError || isHoldExpired ? (
            <div className="flex flex-col items-center py-10 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <QrCode className="h-7 w-7" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0F172A]">
                {terminalError
                  ? "Không thể tải giao dịch"
                  : isHoldExpired
                    ? "Đã hết thời gian giữ chỗ thanh toán"
                    : "Mã giao dịch đã hết hiệu lực"}
              </h3>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                {terminalError
                  ? error || `Đơn #${orderCode} không tồn tại hoặc không thuộc tài khoản của bạn.`
                  : isHoldExpired
                    ? `Thời gian giữ chỗ cho vé ${record?.ticketCode || `#${orderCode}`} đã hết. Nếu bạn vừa chuyển khoản xong, bấm "Kiểm tra thanh toán"; ngược lại hãy quay lại đặt chuyến mới.`
                    : `Đơn #${orderCode} đã bị hủy hoặc hết hạn thanh toán.`}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                {isHoldExpired && (
                  <button
                    type="button"
                    disabled={checking}
                    onClick={() => void checkStatus(false)}
                    className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 font-[family-name:var(--font-ui)] text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${checking ? "animate-spin" : ""}`}
                      aria-hidden="true"
                    />
                    <span>{checking ? "Đang kiểm tra..." : "Kiểm tra thanh toán"}</span>
                  </button>
                )}
                <Link
                  href={isHoldExpired ? "/trips" : backHref}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#F37021] px-5 font-[family-name:var(--font-ui)] text-sm font-bold text-white transition hover:bg-[#DC5F14]"
                >
                  <span>{isHoldExpired ? "Quay lại Tra chuyến" : backLabel}</span>
                </Link>
              </div>
            </div>
          ) : !hydrated ? (
            <div className="flex flex-col items-center py-10">
              <div className="fbus-skeleton h-56 w-56 rounded-3xl" />
              <div className="fbus-skeleton mt-4 h-7 w-56 rounded-full" />
              <div className="fbus-skeleton mt-6 h-12 w-full rounded-xl" />
            </div>
          ) : record?.qrCode ? (
            <div className="space-y-6">
              <div className="flex flex-col items-center text-center">
                <p className="font-[family-name:var(--font-ui)] text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Quét mã VietQR để thanh toán
                </p>

                <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <QRCodeSVG value={record.qrCode} size={220} level="M" />
                </div>

                <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-4 py-1.5 text-xs font-semibold text-amber-900">
                  <span
                    className="h-2 w-2 animate-pulse rounded-full bg-[#F37021]"
                    aria-hidden="true"
                  />
                  <span>Đang chờ chuyển khoản · Tự động kiểm tra mỗi 3s</span>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row">
                {record.checkoutUrl && (
                  <a
                    href={record.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 font-[family-name:var(--font-ui)] text-xs font-bold text-white transition hover:bg-slate-800"
                  >
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    <span>Mở cổng PayOS / App Ngân hàng</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}

                <button
                  type="button"
                  disabled={checking}
                  onClick={() => void checkStatus(false)}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 font-[family-name:var(--font-ui)] text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${checking ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  <span>{checking ? "Đang kiểm tra..." : "Kiểm tra ngay"}</span>
                </button>
              </div>

              {record.mockMode && (
                <button
                  type="button"
                  disabled={mockPaying}
                  onClick={handleMockPay}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-50"
                >
                  {mockPaying ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>
                    {mockPaying
                      ? "Đang xác nhận thanh toán mẫu..."
                      : "Giả lập thanh toán thành công (PayOS Mock)"}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center py-10 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <QrCode className="h-7 w-7" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-[#0F172A]">
                Không còn dữ liệu ảnh QR trong phiên này
              </h3>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
                Nếu bạn đã chuyển khoản cho đơn{" "}
                <strong className="font-mono text-[#0F172A]">#{orderCode}</strong>, hãy bấm
                &ldquo;Kiểm tra thanh toán&rdquo;. Nếu chưa quét mã, hãy quay lại để tạo mã QR mới.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  disabled={checking}
                  onClick={() => void checkStatus(false)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0F172A] px-5 font-[family-name:var(--font-ui)] text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${checking ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  <span>{checking ? "Đang kiểm tra..." : "Kiểm tra thanh toán"}</span>
                </button>
                <Link
                  href={backHref}
                  className="inline-flex h-11 items-center rounded-xl border border-slate-300 bg-white px-5 font-[family-name:var(--font-ui)] text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {backLabel}
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
