"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bus,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  QrCode,
  TicketPlus,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCountdown } from "@/hooks/useCountdown";
import { buildDirectionsUrl, formatTimeVN } from "@/lib/format";
import type { TripItem } from "@/types/student";

export function TripCard({
  trip,
  payingTripId,
  disabled,
  matchBadge,
  isPreviewed = false,
  onPreviewOnMap,
  onBook,
  onPayPending,
}: {
  trip: TripItem;
  payingTripId: string | null;
  disabled: boolean;
  matchBadge?: string | null;
  isPreviewed?: boolean;
  onPreviewOnMap?: () => void;
  onBook: (trip: TripItem) => void;
  onPayPending: (trip: TripItem) => void;
}) {
  const occupancyPct = Math.min(
    100,
    Math.round((trip.confirmedCount / Math.max(1, trip.capacity)) * 100),
  );
  const isFull = trip.availableSeats <= 0;
  const isLastSeat = trip.availableSeats === 1;
  const reservation = trip.myReservation;
  const isBooked = Boolean(reservation);
  const isPendingPayment = reservation?.status === "PENDING_PAYMENT";
  const isPaying = payingTripId === trip.id;

  const countdown = useCountdown(
    isPendingPayment ? reservation?.paymentExpiresAt : null,
  );

  return (
    <article
      onClick={(e) => {
        if (!onPreviewOnMap) return;
        const target = e.target as HTMLElement;
        if (target.closest("button, a")) return;
        onPreviewOnMap();
      }}
      className={`fbus-card rounded-2xl p-5 transition hover:border-slate-300 sm:p-6 ${
        onPreviewOnMap ? "cursor-pointer" : ""
      } ${
        isPreviewed
          ? "border-[#2563EB] ring-2 ring-[#2563EB]/15 bg-blue-50/20"
          : isPendingPayment
            ? "border-amber-300 bg-amber-50/35"
            : isBooked
              ? "border-emerald-200 bg-emerald-50/20"
              : isLastSeat
                ? "border-orange-200"
                : ""
      }`}
    >
      {matchBadge && (
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
            {matchBadge}
          </span>
          {onPreviewOnMap && (
            <span className="text-[11px] font-medium text-slate-400">
              {isPreviewed ? "Đang xem trên bản đồ" : "Bấm thẻ để xem tuyến"}
            </span>
          )}
        </div>
      )}
      <div className="grid items-center gap-5 lg:grid-cols-12">
        {/* Col 1: Time + Route + Pickup Note */}
        <div className="space-y-1.5 lg:col-span-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-display text-3xl font-extrabold tracking-tight text-[#0F172A]">
              {formatTimeVN(trip.departureTime)}
            </span>

            {isBooked && reservation ? (
              <StatusBadge
                status={reservation.status}
                waitlistPosition={reservation.waitlistPosition}
              />
            ) : isLastSeat ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 font-[family-name:var(--font-ui)] text-xs font-bold text-[#F37021]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#F37021]" aria-hidden="true" />
                Còn 1 ghế cuối
              </span>
            ) : trip.backup ? (
              <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-[family-name:var(--font-ui)] text-xs font-semibold text-sky-700">
                Xe tăng cường
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-[#F8FAFC] px-2.5 py-0.5 font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-600">
                Mở đăng ký
              </span>
            )}
          </div>

          <h3 className="font-display text-base font-bold text-[#0F172A]">
            {trip.origin.name}{" "}
            <span className="text-[#F37021]" aria-hidden="true">
              →
            </span>{" "}
            <span>{trip.destination.name}</span>
          </h3>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            {trip.origin.addressNote && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {trip.origin.addressNote}
              </span>
            )}
            <a
              href={buildDirectionsUrl(trip.origin, trip.destination)}
              target="_blank"
              rel="noopener noreferrer"
              title={`Chỉ đường Google Maps từ ${trip.origin.name} đến ${trip.destination.name}`}
              className="inline-flex items-center gap-1 font-semibold text-[#F37021] hover:text-[#DC5F14] hover:underline"
            >
              <span>Chỉ đường</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Col 2: Capacity Progress / Hold Timer */}
        <div className="space-y-2 lg:col-span-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
              <Bus className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Sức chứa {trip.capacity} chỗ
            </span>

            {isPendingPayment && reservation?.paymentExpiresAt ? (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                  countdown.isExpired
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-amber-300 bg-amber-50 text-amber-800"
                }`}
              >
                <Clock className="h-3 w-3" aria-hidden="true" />
                {countdown.isExpired ? "Hết hạn giữ chỗ" : `Còn ${countdown.formatted}`}
              </span>
            ) : isFull ? (
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-[family-name:var(--font-ui)] text-[11px] font-bold text-slate-700">
                Hết ghế ({trip.waitlistCount} chờ)
              </span>
            ) : (
              <span
                className={`rounded-full border px-2.5 py-0.5 font-[family-name:var(--font-ui)] text-[11px] font-bold ${
                  isLastSeat
                    ? "border-orange-200 bg-orange-50 text-[#F37021]"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                Còn {trip.availableSeats} ghế
              </span>
            )}
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all ${
                isPendingPayment
                  ? "bg-amber-500"
                  : isBooked
                    ? "bg-emerald-600"
                    : isFull
                      ? "bg-slate-500"
                      : "bg-[#F37021]"
              }`}
              style={{ width: `${occupancyPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {isBooked && reservation ? (
                <>
                  Mã vé:{" "}
                  <strong className="font-mono text-[#0F172A]">
                    {reservation.ticketCode}
                  </strong>
                </>
              ) : (
                <>
                  Đã đặt:{" "}
                  <strong className="font-mono text-[#0F172A]">
                    {trip.confirmedCount}/{trip.capacity}
                  </strong>
                </>
              )}
            </span>
            <span className={isLastSeat ? "font-semibold text-[#F37021]" : ""}>
              {isPendingPayment
                ? "Hoàn tất thanh toán 7.000₫"
                : isBooked
                  ? "Đã ghi nhận trên chuyến"
                  : isFull
                    ? "Xếp hàng chờ FIFO"
                    : `${occupancyPct}% lấp đầy`}
            </span>
          </div>
        </div>

        {/* Col 3: Action CTA */}
        <div className="flex flex-col items-stretch gap-1.5 lg:col-span-3">
          {isPendingPayment ? (
            <>
              <button
                type="button"
                disabled={isPaying || countdown.isExpired}
                onClick={() => onPayPending(trip)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F37021] px-4 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPaying ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {isPaying
                    ? "Đang mở PayOS..."
                    : countdown.isExpired
                      ? "Hết hạn giữ chỗ"
                      : "Thanh toán 7.000₫"}
                </span>
              </button>
              <Link
                href="/my-tickets"
                className="text-center text-[11px] font-medium text-slate-500 hover:text-[#F37021] hover:underline"
              >
                Quản lý trong Vé của tôi
              </Link>
            </>
          ) : isBooked ? (
            <>
              <Link
                href="/my-tickets"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 font-[family-name:var(--font-ui)] text-sm font-bold text-white transition hover:bg-slate-800"
              >
                <QrCode className="h-4 w-4 text-[#F37021]" aria-hidden="true" />
                <span>Xem vé &amp; Mã QR</span>
              </Link>
              <p className="text-center text-[11px] text-slate-400">
                Xuất trình QR tại cửa xe
              </p>
            </>
          ) : isFull ? (
            <>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onBook(trip)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 font-[family-name:var(--font-ui)] text-sm font-bold text-[#0F172A] transition hover:border-[#0F172A] hover:bg-slate-50 disabled:opacity-50"
              >
                <TicketPlus className="h-4 w-4 text-slate-600" aria-hidden="true" />
                <span>Vào hàng chờ</span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                  #{trip.waitlistCount + 1}
                </span>
              </button>
              <p className="text-center text-[11px] text-slate-400">
                Tự động đôn khi có người hủy
              </p>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onBook(trip)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F37021] px-4 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14] disabled:opacity-50"
              >
                <span>Đặt chỗ ngay</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="text-center text-[11px] text-slate-400">
                Giữ ghế trực tuyến tức thì
              </p>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
