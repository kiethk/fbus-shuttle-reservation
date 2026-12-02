"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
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

export function BookTripModal({
  trip,
  passInfo,
  walletBalance,
  onClose,
  onBooked,
}: {
  trip: TripItem | null;
  passInfo: CachedPassInfo | null;
  walletBalance: number | null;
  onClose: () => void;
  onBooked: () => Promise<TripItem[] | void>;
}) {
  const router = useRouter();
  const [booking, setBooking] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<BookedReservationResult | null>(null);
  const [serverPaymentExpiresAt, setServerPaymentExpiresAt] = useState<string | null>(null);

  useEffect(() => {
    setError("");
    setResult(null);
    setServerPaymentExpiresAt(null);
    setBooking(false);
    setPaying(false);
  }, [trip?.id]);

  function handleClose() {
    setError("");
    setResult(null);
    setServerPaymentExpiresAt(null);
    setBooking(false);
    setPaying(false);
    onClose();
  }

  const passCoversTrip = Boolean(
    trip &&
      passInfo?.hasPass &&
      passInfo.validUntil &&
      new Date(passInfo.validUntil) >= new Date(trip.departureTime),
  );
  const walletCoversSingleTrip = (walletBalance ?? 0) >= SINGLE_TRIP_PRICE;

  async function handleConfirmBook() {
    if (!trip) return;
    setError("");
    setBooking(true);
    try {
      const res = await apiFetch<{ reservation: BookedReservationResult }>(
        "/api/reservations",
        {
          method: "POST",
          body: JSON.stringify({ tripId: trip.id }),
        },
      );
      setResult(res.reservation);

      // Sync header wallet pill immediately if single trip was auto-paid via F-BUS Wallet
      if (!passCoversTrip && res.reservation.status === "CONFIRMED") {
        window.dispatchEvent(new Event("fbus:wallet-updated"));
      }
      const refreshedTrips = await onBooked();
      if (Array.isArray(refreshedTrips)) {
        const matched = refreshedTrips.find(
          (t) =>
            t.myReservation?.id === res.reservation.id ||
            t.id === (res.reservation.tripInfo?.id ?? trip.id),
        );
        if (matched?.myReservation?.paymentExpiresAt) {
          setServerPaymentExpiresAt(matched.myReservation.paymentExpiresAt);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đặt chỗ thất bại");
    } finally {
      setBooking(false);
    }
  }

  async function handlePaySingleTrip() {
    if (!result || !trip) return;
    setError("");
    setPaying(true);
    try {
      const res = await apiFetch<CheckoutResponse>(
        `/api/reservations/${result.id}/pay`,
        { method: "POST" },
      );

      const routeLabel = result.tripInfo
        ? `${result.tripInfo.origin} → ${result.tripInfo.destination}`
        : `${trip.origin.name} → ${trip.destination.name}`;
      const departureTime = result.tripInfo?.departureTime ?? trip.departureTime;

      saveCheckoutSession({
        orderCode: res.orderCode,
        purpose: "ticket",
        reservationId: result.id,
        ticketCode: result.ticketCode,
        routeLabel,
        departureTime,
        amount: res.amount,
        checkoutUrl: res.checkoutUrl,
        qrCode: res.qrCode,
        mockMode: res.mockMode,
        paymentExpiresAt:
          serverPaymentExpiresAt ??
          new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      });

      handleClose();
      router.push(`/pass/checkout?orderCode=${res.orderCode}&purpose=ticket`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 410) {
        setError("Đã quá hạn giữ chỗ 10 phút. Vui lòng đóng và đặt lại chuyến.");
        await onBooked();
      } else {
        setError(
          err instanceof Error ? err.message : "Không tạo được giao dịch thanh toán",
        );
      }
      setPaying(false);
    }
  }

  const title = result
    ? result.status === "PENDING_PAYMENT"
      ? "Đã giữ chỗ · Chờ thanh toán"
      : "Đặt chỗ thành công"
    : trip && trip.availableSeats <= 0
      ? "Xác nhận đăng ký hàng chờ"
      : "Xác nhận đặt chỗ F-BUS";

  return (
    <ModalDialog
      open={Boolean(trip)}
      onClose={handleClose}
      title={title}
      subtitle={
        trip
          ? `${trip.origin.name} → ${trip.destination.name} · ${formatDateTimeVN(
              trip.departureTime,
            )}`
          : undefined
      }
    >
      {result ? (
        result.status === "PENDING_PAYMENT" ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center">
              <StatusBadge status="PENDING_PAYMENT" />
              <p className="mt-3 font-mono text-xl font-extrabold text-[#0F172A]">
                {result.ticketCode}
              </p>
              <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Ghế đang được giữ trong 10 phút
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Hoàn tất thanh toán{" "}
                <strong className="font-mono">{formatVnd(SINGLE_TRIP_PRICE)}</strong> qua PayOS
                VietQR để xác nhận chỗ và nhận mã QR lên xe.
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
                onClick={handlePaySingleTrip}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F37021] px-5 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14] disabled:opacity-60"
              >
                {paying ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {paying
                    ? "Đang tạo mã PayOS..."
                    : `Thanh toán ${formatVnd(SINGLE_TRIP_PRICE)} ngay`}
                </span>
              </button>

              <Link
                href="/my-tickets"
                onClick={handleClose}
                className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white font-[family-name:var(--font-ui)] text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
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

            {!passCoversTrip && result.status === "CONFIRMED" && (
              <p className="text-xs font-medium text-emerald-700">
                Đã tự động trừ <strong className="font-mono">7.000₫</strong> từ Ví F-BUS.
              </p>
            )}

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleClose}
                className="h-11 flex-1 rounded-xl border border-slate-300 font-[family-name:var(--font-ui)] text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Đóng
              </button>
              <Link
                href="/my-tickets"
                onClick={handleClose}
                className="inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F37021] font-[family-name:var(--font-ui)] text-sm font-bold text-white transition hover:bg-[#DC5F14]"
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
                    className="inline-flex items-center gap-1 font-bold text-[#F37021] hover:underline"
                  >
                    <span>Mua Thẻ Tuần / Thẻ Tháng ngay</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            )}

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs leading-relaxed text-slate-700">
              <div className="flex items-start gap-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#F37021]" aria-hidden="true" />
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
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                <div>
                  {passCoversTrip ? (
                    <p>
                      Thanh toán: <strong className="text-emerald-700">Miễn phí bằng Thẻ F-BUS</strong>
                    </p>
                  ) : walletCoversSingleTrip ? (
                    <p>
                      Thanh toán vé lượt:{" "}
                      <strong className="font-mono text-[#0F172A]">7.000₫</strong> (tự động trừ từ
                      Ví F-BUS · số dư{" "}
                      <span className="font-mono font-semibold">
                        {formatVnd(walletBalance ?? 0)}
                      </span>
                      ).
                    </p>
                  ) : (
                    <p>
                      Thanh toán vé lượt:{" "}
                      <strong className="font-mono text-[#0F172A]">7.000₫</strong> qua PayOS
                      VietQR (giữ chỗ <strong>10 phút</strong>). Hoặc{" "}
                      <Link
                        href="/pass"
                        onClick={handleClose}
                        className="font-semibold text-[#F37021] hover:underline"
                      >
                        mua Thẻ Tuần/Tháng
                      </Link>
                      .
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <p>
                  Lưu ý Strike: Hủy vé <strong>Đã có chỗ</strong> sau mốc{" "}
                  <strong>T-30 phút</strong> trước giờ chạy sẽ tính{" "}
                  <strong>+1 Strike</strong> (và không hoàn tiền vé lượt).
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={handleClose}
                className="h-11 rounded-xl border border-slate-300 bg-white px-5 font-[family-name:var(--font-ui)] text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={booking}
                onClick={handleConfirmBook}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#F37021] px-5 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14] disabled:opacity-60"
              >
                {booking && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>
                  {booking
                    ? "Đang giữ chỗ..."
                    : trip.availableSeats > 0
                      ? "Xác nhận đặt chỗ"
                      : "Xác nhận vào hàng chờ"}
                </span>
              </button>
            </div>
          </div>
        )
      )}
    </ModalDialog>
  );
}
