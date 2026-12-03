"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Loader2,
  QrCode,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ApiError, apiFetch, CachedPassInfo } from "@/lib/api";
import { saveCheckoutSession } from "@/lib/checkoutStorage";
import { formatDateTimeVN, formatVnd } from "@/lib/format";
import type {
  BookedReservationResult,
  CheckoutResponse,
  TripItem,
} from "@/types/student";

const SINGLE_TRIP_PRICE = 7000;

export interface BookTripSegment {
  fromName: string;
  toName: string;
  boardingStopOrder: number | null;
  alightingStopOrder: number | null;
  departureTime: string | null;
  vehicleCode: string | null;
}

type PaymentMethod = "PASS" | "WALLET" | "QR";

export function BookTripModal({
  trip,
  segment,
  passInfo,
  walletBalance,
  onClose,
  onBooked,
}: {
  trip: TripItem | null;
  segment?: BookTripSegment | null;
  passInfo: CachedPassInfo | null;
  walletBalance: number | null;
  onClose: () => void;
  onBooked: () => Promise<TripItem[] | void>;
}) {
  const router = useRouter();
  const [booking, setBooking] = useState(false);
  const [paying, setPaying] = useState(false);
  const [mockPaying, setMockPaying] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<BookedReservationResult | null>(null);
  const [qrSession, setQrSession] = useState<CheckoutResponse | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("WALLET");

  const effectiveDepartureTime = segment?.departureTime ?? trip?.departureTime ?? null;
  const effectiveOriginName = segment?.fromName ?? trip?.origin.name ?? "";
  const effectiveDestName = segment?.toName ?? trip?.destination.name ?? "";

  const passCoversTrip = Boolean(
    trip &&
      effectiveDepartureTime &&
      passInfo?.hasPass &&
      passInfo.validUntil &&
      new Date(passInfo.validUntil) >= new Date(effectiveDepartureTime),
  );
  const walletCoversSingleTrip = (walletBalance ?? 0) >= SINGLE_TRIP_PRICE;

  useEffect(() => {
    setError("");
    setResult(null);
    setQrSession(null);
    setBooking(false);
    setPaying(false);
    setMockPaying(false);
    if (passCoversTrip) {
      setPaymentMethod("PASS");
    } else if (walletCoversSingleTrip) {
      setPaymentMethod("WALLET");
    } else {
      setPaymentMethod("QR");
    }
  }, [trip?.id, segment?.boardingStopOrder, segment?.alightingStopOrder, passCoversTrip, walletCoversSingleTrip]);

  useEffect(() => {
    if (!qrSession || !trip) return;
    const timer = window.setInterval(async () => {
      try {
        const res = await apiFetch<{ status: string; ticketCode?: string | null }>(
          `/api/passes/status/${qrSession.orderCode}`,
        );
        if (res.status === "PAID") {
          window.clearInterval(timer);
          setQrSession(null);
          void onBooked();
          setResult({
            id: String(qrSession.orderCode),
            ticketCode: res.ticketCode ?? "",
            status: "CONFIRMED",
            waitlistPosition: null,
            qrData: res.ticketCode ?? "",
            tripInfo: {
              id: trip.id,
              origin: effectiveOriginName,
              destination: effectiveDestName,
              departureTime: effectiveDepartureTime ?? trip.departureTime,
            },
          });
        } else if (res.status === "CANCELLED") {
          window.clearInterval(timer);
          setError("Giao dịch chuyển khoản đã bị hủy hoặc hết hạn.");
          setQrSession(null);
        }
      } catch {
        // Keep polling transiently
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [qrSession, trip, effectiveOriginName, effectiveDestName, effectiveDepartureTime, onBooked]);

  function handleClose() {
    setError("");
    setResult(null);
    setQrSession(null);
    setBooking(false);
    setPaying(false);
    setMockPaying(false);
    onClose();
  }

  async function redirectToPayosCheckout(reservation: BookedReservationResult) {
    setPaying(true);
    try {
      const res = await apiFetch<CheckoutResponse>(
        `/api/reservations/${reservation.id}/pay`,
        { method: "POST" },
      );

      const routeLabel = reservation.tripInfo
        ? `${reservation.tripInfo.origin} → ${reservation.tripInfo.destination}`
        : `${effectiveOriginName} → ${effectiveDestName}`;
      const depTime = reservation.tripInfo?.departureTime ?? effectiveDepartureTime ?? undefined;

      saveCheckoutSession({
        orderCode: res.orderCode,
        purpose: "ticket",
        reservationId: reservation.id,
        ticketCode: reservation.ticketCode,
        routeLabel,
        departureTime: depTime,
        amount: res.amount,
        checkoutUrl: res.checkoutUrl,
        qrCode: res.qrCode,
        mockMode: res.mockMode,
        paymentExpiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      });

      handleClose();
      router.push(`/pass/checkout?orderCode=${res.orderCode}&purpose=ticket`);
    } catch (err) {
      setResult(reservation);
      setError(
        err instanceof ApiError && err.status === 410
          ? "Đã quá hạn giữ chỗ 10 phút. Vui lòng đóng và đặt lại chuyến."
          : err instanceof Error
            ? err.message
            : "Không tạo được giao dịch thanh toán.",
      );
      setPaying(false);
    }
  }

  async function handleConfirmBook() {
    if (!trip) return;
    setError("");
    setBooking(true);
    try {
      if (paymentMethod === "QR" && trip.availableSeats > 0) {
        const res = await apiFetch<CheckoutResponse>("/api/reservations/qr-checkout", {
          method: "POST",
          body: JSON.stringify({
            tripId: trip.id,
            boardingStopOrder: segment?.boardingStopOrder ?? undefined,
            alightingStopOrder: segment?.alightingStopOrder ?? undefined,
          }),
        });
        setQrSession(res);
        return;
      }

      const res = await apiFetch<{ reservation: BookedReservationResult }>(
        "/api/reservations",
        {
          method: "POST",
          body: JSON.stringify({
            tripId: trip.id,
            boardingStopOrder: segment?.boardingStopOrder ?? undefined,
            alightingStopOrder: segment?.alightingStopOrder ?? undefined,
            paymentMethod,
          }),
        },
      );

      // Sync header wallet pill if wallet was deducted
      if (paymentMethod === "WALLET" && res.reservation.status === "CONFIRMED") {
        window.dispatchEvent(new Event("fbus:wallet-updated"));
      }

      void onBooked();

      if (res.reservation.status === "PENDING_PAYMENT") {
        await redirectToPayosCheckout(res.reservation);
        return;
      }

      setResult(res.reservation);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đặt chỗ thất bại");
    } finally {
      setBooking(false);
    }
  }

  async function handleMockQrPay() {
    if (!qrSession || !trip) return;
    setMockPaying(true);
    setError("");
    try {
      const res = await apiFetch<{ status: string; ticketCode?: string | null }>(
        `/api/passes/mock-pay/${qrSession.orderCode}`,
        { method: "POST" },
      );
      if (res.status === "PAID") {
        setQrSession(null);
        void onBooked();
        setResult({
          id: String(qrSession.orderCode),
          ticketCode: res.ticketCode ?? "",
          status: "CONFIRMED",
          waitlistPosition: null,
          qrData: res.ticketCode ?? "",
          tripInfo: {
            id: trip.id,
            origin: effectiveOriginName,
            destination: effectiveDestName,
            departureTime: effectiveDepartureTime ?? trip.departureTime,
          },
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể mô phỏng thanh toán.");
    } finally {
      setMockPaying(false);
    }
  }

  const title = result
    ? result.status === "PENDING_PAYMENT"
      ? "Đã giữ chỗ · Chờ thanh toán"
      : "Đặt chỗ thành công"
    : qrSession
      ? "Quét mã QR thanh toán vé lượt"
      : trip && trip.availableSeats <= 0
        ? "Xác nhận đăng ký hàng chờ"
        : "Xác nhận đặt chỗ F-BUS";

  const subtitle = trip
    ? `${effectiveOriginName} → ${effectiveDestName}${
        segment?.vehicleCode ? ` · Xe ${segment.vehicleCode}` : ""
      }${effectiveDepartureTime ? ` · ${formatDateTimeVN(effectiveDepartureTime)}` : ""}`
    : undefined;

  return (
    <ModalDialog
      open={Boolean(trip)}
      onClose={handleClose}
      title={title}
      subtitle={subtitle}
    >
      {qrSession ? (
        <div className="flex flex-col items-center space-y-4 text-center">
          {error && (
            <div className="w-full rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-left text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            {qrSession.qrCode ? (
              <QRCodeSVG value={qrSession.qrCode} size={200} level="M" />
            ) : (
              <p className="py-12 text-xs text-slate-500">Đang khởi tạo mã QR...</p>
            )}
          </div>

          <div className="space-y-1">
            <p className="font-mono text-lg font-extrabold text-[#EA580C]">
              {formatVnd(qrSession.amount)}
            </p>
            <p className="text-xs text-slate-600">
              Quét mã bằng ứng dụng ngân hàng để thanh toán. Vé sẽ được tạo ngay khi nhận chuyển khoản.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#EA580C]" />
              <span>Đang chờ chuyển khoản</span>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2 pt-2">
            {qrSession.mockMode && (
              <button
                type="button"
                disabled={mockPaying}
                onClick={() => void handleMockQrPay()}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-amber-300 bg-amber-50 text-xs font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
              >
                {mockPaying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Mô phỏng đã thanh toán (Mock)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setQrSession(null);
                setError("");
              }}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Quay lại (không tạo vé)
            </button>
          </div>
        </div>
      ) : result ? (
        result.status === "PENDING_PAYMENT" ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center">
              <StatusBadge status="PENDING_PAYMENT" />
              <p className="mt-3 font-mono text-xl font-extrabold text-[#0F172A]">
                {result.ticketCode}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Ghế đang được giữ trong 10 phút. Hoàn tất thanh toán{" "}
                <strong className="font-mono">{formatVnd(SINGLE_TRIP_PRICE)}</strong> bằng chuyển
                khoản QR để nhận mã QR lên xe.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={paying}
                onClick={() => void redirectToPayosCheckout(result)}
                className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-5 text-sm font-bold text-white transition hover:bg-[#DC5F14] disabled:opacity-60"
              >
                {paying ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {paying
                    ? "Đang chuyển sang thanh toán..."
                    : `Thanh toán ${formatVnd(SINGLE_TRIP_PRICE)} ngay`}
                </span>
              </button>

              <Link
                href="/my-tickets"
                onClick={handleClose}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Để sau · Xem ở Vé của tôi
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-center">
            <div className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <StatusBadge
                status={result.status}
                waitlistPosition={result.waitlistPosition}
              />
            </div>

            <div className="mx-auto flex w-fit flex-col items-center rounded-2xl border border-slate-200 bg-white p-5">
              <QRCodeSVG value={result.qrData || result.ticketCode} size={172} level="M" />
              <p className="mt-3 font-mono text-base font-extrabold text-[#0F172A]">
                {result.ticketCode}
              </p>
            </div>

            {paymentMethod === "WALLET" && result.status === "CONFIRMED" && (
              <p className="text-xs font-medium text-emerald-700">
                Đã thanh toán <strong className="font-mono">7.000₫</strong> từ Ví F-BUS.
              </p>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="h-11 flex-1 cursor-pointer rounded-xl border border-slate-300 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Đóng
              </button>
              <Link
                href="/my-tickets"
                onClick={handleClose}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] text-sm font-bold text-white transition hover:bg-[#DC5F14]"
              >
                <span>Mở Vé của tôi</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )
      ) : (
        trip && (
          <div className="space-y-4">
            {error && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-700"
              >
                <p>{error}</p>
                {(error.toLowerCase().includes("thẻ") ||
                  error.toLowerCase().includes("48")) && (
                  <Link
                    href="/pass"
                    onClick={handleClose}
                    className="inline-flex items-center gap-1 font-bold text-[#EA580C] hover:underline"
                  >
                    <span>Mua Thẻ Tuần / Thẻ Tháng ngay</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}

            {/* Payment Method Selector */}
            {trip.availableSeats > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0F172A]">Chọn hình thức thanh toán</p>
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!passCoversTrip}
                    onClick={() => setPaymentMethod("PASS")}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      paymentMethod === "PASS"
                        ? "border-[#2563EB] bg-blue-50/60 ring-2 ring-[#2563EB]/15"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Ticket className="h-4 w-4 text-emerald-600" />
                      <span>
                        <strong className="block text-[#0F172A]">Thẻ F-BUS</strong>
                        <span className="text-[11px] text-slate-500">
                          {passCoversTrip ? "Đang hoạt động" : "Chưa có thẻ còn hạn"}
                        </span>
                      </span>
                    </span>
                    <span className="font-mono font-extrabold text-emerald-700">0đ</span>
                  </button>

                  <button
                    type="button"
                    disabled={!walletCoversSingleTrip}
                    onClick={() => setPaymentMethod("WALLET")}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      paymentMethod === "WALLET"
                        ? "border-[#2563EB] bg-blue-50/60 ring-2 ring-[#2563EB]/15"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Wallet className="h-4 w-4 text-[#2563EB]" />
                      <span>
                        <strong className="block text-[#0F172A]">Ví F-BUS</strong>
                        <span className="text-[11px] text-slate-500">
                          Số dư: {formatVnd(walletBalance ?? 0)}
                          {!walletCoversSingleTrip ? " (không đủ 7.000đ)" : ""}
                        </span>
                      </span>
                    </span>
                    <span className="font-mono font-extrabold text-[#0F172A]">7.000đ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("QR")}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                      paymentMethod === "QR"
                        ? "border-[#EA580C] bg-orange-50/70 ring-2 ring-[#EA580C]/15"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <QrCode className="h-4 w-4 text-[#EA580C]" />
                      <span>
                        <strong className="block text-[#0F172A]">Chuyển khoản QR (Vé lượt)</strong>
                        <span className="text-[11px] text-slate-500">
                          Quét mã thanh toán trực tiếp · Chỉ tạo vé khi đã thanh toán
                        </span>
                      </span>
                    </span>
                    <span className="font-mono font-extrabold text-[#EA580C]">7.000đ</span>
                  </button>

                  {!passCoversTrip && (
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                      <span>Đi nhiều chuyến mỗi ngày?</span>
                      <Link
                        href="/pass"
                        onClick={handleClose}
                        className="inline-flex items-center gap-1 font-bold text-[#EA580C] hover:underline"
                      >
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xem Thẻ F-BUS</span>
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs leading-relaxed text-slate-700">
              <div className="flex items-start gap-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" aria-hidden="true" />
                <p>
                  Tình trạng ghế:{" "}
                  <strong className="text-[#0F172A]">
                    {trip.availableSeats > 0
                      ? `Còn ${trip.availableSeats} ghế trống`
                      : `Hết ghế (hiện có ${trip.waitlistCount} người chờ)`}
                  </strong>
                </p>
              </div>

              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <p>
                  Hủy vé muộn (trong vòng <strong>30 phút</strong> trước giờ xe chạy) sẽ bị ghi nhận{" "}
                  <strong>1 lần vi phạm</strong> và không hoàn tiền vé lượt.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleClose}
                className="h-11 cursor-pointer rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={booking || paying}
                onClick={() => void handleConfirmBook()}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#EA580C] px-5 text-sm font-bold text-white transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {(booking || paying) && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {booking
                    ? "Đang xử lý..."
                    : trip.availableSeats <= 0
                      ? "Xác nhận vào hàng chờ"
                      : paymentMethod === "QR"
                        ? "Thanh toán QR & Đặt chỗ"
                        : "Xác nhận đặt chỗ"}
                </span>
              </button>
            </div>
          </div>
        )
      )}
    </ModalDialog>
  );
}
