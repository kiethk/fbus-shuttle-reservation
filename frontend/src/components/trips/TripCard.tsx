"use client";

import Link from "next/link";
import {
  ArrowRight,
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
      className={`fbus-card rounded-2xl p-4 sm:p-5 transition hover:border-slate-300 ${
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
      {/* Row 1: Departure Time + Badges + Seat Availability */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-2xl font-extrabold tracking-tight text-[#0F172A]">
            {formatTimeVN(trip.departureTime)}
          </span>

          {matchBadge && (
            <span className="inline-flex items-center whitespace-nowrap rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2563EB]">
              {matchBadge}
            </span>
          )}

          {isBooked && reservation ? (
            <StatusBadge
              status={reservation.status}
              waitlistPosition={reservation.waitlistPosition}
            />
          ) : isLastSeat ? (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-bold text-[#EA580C]">
              Còn 1 ghế cuối
            </span>
          ) : trip.backup ? (
            <span className="inline-flex items-center whitespace-nowrap rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
              Xe tăng cường
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {isPendingPayment && reservation?.paymentExpiresAt ? (
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                countdown.isExpired
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-amber-300 bg-amber-50 text-amber-800"
              }`}
            >
              <Clock className="h-3 w-3" aria-hidden="true" />
              {countdown.isExpired ? "Hết hạn" : `Còn ${countdown.formatted}`}
            </span>
          ) : isFull ? (
            <span className="whitespace-nowrap rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
              Hết ghế · {trip.waitlistCount} chờ
            </span>
          ) : (
            <span
              className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                isLastSeat
                  ? "border-orange-200 bg-orange-50 text-[#EA580C]"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              Còn {trip.availableSeats}/{trip.capacity} ghế
            </span>
          )}
        </div>
      </div>

      {/* Row 2: Route Info + Single-line Action CTA */}
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="font-display text-[15px] font-bold leading-snug text-[#0F172A]">
            {trip.origin.name}{" "}
            <span className="text-[#EA580C]" aria-hidden="true">
              →
            </span>{" "}
            {trip.destination.name}
          </h3>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            {trip.origin.addressNote && (
              <span className="inline-flex min-w-0 items-center gap-1 truncate">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="truncate">{trip.origin.addressNote}</span>
              </span>
            )}
            <a
              href={buildDirectionsUrl(trip.origin, trip.destination)}
              target="_blank"
              rel="noopener noreferrer"
              title={`Chỉ đường Google Maps từ ${trip.origin.name} đến ${trip.destination.name}`}
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#EA580C] hover:text-[#DC5F14] hover:underline"
            >
              <span>Chỉ đường</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
            {isBooked && reservation && (
              <span className="shrink-0 text-slate-500">
                Mã vé:{" "}
                <strong className="font-mono text-[#0F172A]">{reservation.ticketCode}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-0.5">
            <div className="h-1.5 flex-1 max-w-[200px] overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${
                  isPendingPayment
                    ? "bg-amber-500"
                    : isBooked
                      ? "bg-emerald-600"
                      : isFull
                        ? "bg-slate-400"
                        : "bg-[#EA580C]"
                }`}
                style={{ width: `${occupancyPct}%` }}
              />
            </div>
            <span className="text-[11px] text-slate-400">
              {occupancyPct}% lấp đầy
            </span>
          </div>
        </div>

        {/* Single-line crisp CTA + outline Xem tuyến button */}
        <div className="flex shrink-0 flex-col gap-1.5 sm:min-w-[148px]">
          {isPendingPayment ? (
            <button
              type="button"
              disabled={isPaying || countdown.isExpired}
              onClick={() => onPayPending(trip)}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isPaying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isPaying
                  ? "Đang mở thanh toán..."
                  : countdown.isExpired
                    ? "Hết hạn giữ chỗ"
                    : "Thanh toán 7.000đ"}
              </span>
            </button>
          ) : isBooked ? (
            <Link
              href="/my-tickets"
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0F172A] px-4 text-xs font-extrabold text-white transition hover:bg-slate-800"
            >
              <QrCode className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
              <span>Xem mã QR</span>
            </Link>
          ) : isFull ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onBook(trip)}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-[#0F172A] transition hover:border-[#0F172A] hover:bg-slate-50 disabled:opacity-50"
            >
              <TicketPlus className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
              <span>Vào hàng chờ</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onBook(trip)}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-50"
            >
              <span>Đặt chỗ ngay</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          {onPreviewOnMap && (
            <button
              type="button"
              onClick={onPreviewOnMap}
              className={`inline-flex h-9 w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition ${
                isPreviewed
                  ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                  : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
              }`}
            >
              {isPreviewed ? "Đang xem tuyến" : "Xem tuyến"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
