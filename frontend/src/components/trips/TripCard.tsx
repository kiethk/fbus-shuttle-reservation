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
  selectedOriginId,
  matchBadge,
  isPreviewed = false,
  onPreviewOnMap,
  onBook,
  onPayPending,
}: {
  trip: TripItem;
  payingTripId: string | null;
  disabled: boolean;
  selectedOriginId?: string;
  matchBadge?: string | null;
  isPreviewed?: boolean;
  onPreviewOnMap?: () => void;
  onBook: (trip: TripItem) => void;
  onPayPending: (trip: TripItem) => void;
}) {
  const stops = trip.stops ?? [];
  const matchedStop =
    selectedOriginId && stops.length > 1
      ? stops.slice(0, -1).find((s) => s.locationId === selectedOriginId)
      : undefined;
  const displayDepartureTime = matchedStop?.departureTime ?? trip.departureTime;
  const displayOriginName = matchedStop?.name ?? trip.origin.name;
  const hasIntermediateBoarding = Boolean(matchedStop && matchedStop.stopOrder > 1);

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
          <div>
            <span className="font-mono text-2xl font-extrabold tracking-tight text-[#0F172A]">
              {formatTimeVN(displayDepartureTime)}
            </span>
            {hasIntermediateBoarding && (
              <span className="ml-2 text-[11px] font-medium text-slate-500">
                (Trạm đầu {formatTimeVN(trip.departureTime)})
              </span>
            )}
          </div>

          {trip.tripPhase === "BOARDING" && <StatusBadge status="BOARDING" />}
          {trip.tripPhase === "IN_TRANSIT" && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
              <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
              Xe đang qua trạm {trip.currentBoardingStopOrder ?? 2}
            </span>
          )}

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

        {isPendingPayment && reservation?.paymentExpiresAt && (
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 font-mono text-[11px] font-bold ${
                countdown.isExpired
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-amber-300 bg-amber-50 text-amber-800"
              }`}
            >
              <Clock className="h-3 w-3" aria-hidden="true" />
              {countdown.isExpired ? "Hết hạn" : `Còn ${countdown.formatted}`}
            </span>
          </div>
        )}
      </div>

      {/* Row 2: Route Info + Single-line Action CTA */}
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className="font-display text-[15px] font-bold leading-snug text-[#0F172A]">
            {displayOriginName}{" "}
            <span className="text-[#EA580C]" aria-hidden="true">
              →
            </span>{" "}
            {trip.destination.name}
          </h3>

          {stops.length > 2 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
              {stops.map((stop, idx) => {
                const isSelectedStop = matchedStop?.locationId === stop.locationId;
                const isCurrentOrPast =
                  (trip.currentBoardingStopOrder ?? 1) > stop.stopOrder &&
                  idx < stops.length - 1;
                return (
                  <span key={`${stop.stopOrder}-${stop.locationId}`} className="inline-flex items-center gap-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${
                        isSelectedStop
                          ? "bg-orange-50 font-bold text-[#EA580C] ring-1 ring-orange-200"
                          : isCurrentOrPast
                            ? "bg-slate-100 text-slate-400 line-through"
                            : "bg-slate-100/80 text-slate-600"
                      }`}
                    >
                      <span className="font-mono font-semibold">
                        {formatTimeVN(stop.departureTime)}
                      </span>
                      <span>{stop.name}</span>
                    </span>
                    {idx < stops.length - 1 && (
                      <span className="text-slate-300" aria-hidden="true">
                        →
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          )}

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
            <span
              className={`whitespace-nowrap text-xs font-bold ${
                isFull
                  ? "text-slate-600"
                  : isLastSeat
                    ? "text-[#EA580C]"
                    : "text-[#0F172A]"
              }`}
            >
              {isFull
                ? `Hết ghế (${trip.waitlistCount} chờ)`
                : `Còn ${trip.availableSeats}/${trip.capacity} ghế`}
            </span>
          </div>
        </div>

        {/* Mobile: 2-column side-by-side equal-height buttons; Desktop: stacked right column */}
        <div
          className={`shrink-0 ${
            onPreviewOnMap
              ? "grid grid-cols-2 gap-2 sm:flex sm:min-w-[148px] sm:flex-col sm:gap-1.5"
              : "flex flex-col sm:min-w-[148px]"
          }`}
        >
          {onPreviewOnMap && (
            <button
              type="button"
              onClick={onPreviewOnMap}
              className={`order-1 inline-flex h-10 w-full cursor-pointer items-center justify-center whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition sm:order-2 sm:h-9 ${
                isPreviewed
                  ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                  : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
              }`}
            >
              {isPreviewed ? "Đang xem tuyến" : "Xem tuyến"}
            </button>
          )}

          {isPendingPayment ? (
            <button
              type="button"
              disabled={isPaying || countdown.isExpired}
              onClick={() => onPayPending(trip)}
              className="order-2 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-60 sm:order-1"
            >
              {isPaying ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {isPaying
                  ? "Đang mở..."
                  : countdown.isExpired
                    ? "Hết hạn"
                    : "Thanh toán 7.000đ"}
              </span>
            </button>
          ) : isBooked ? (
            <Link
              href="/my-tickets"
              className="order-2 inline-flex h-10 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0F172A] px-4 text-xs font-extrabold text-white transition hover:bg-slate-800 sm:order-1"
            >
              <QrCode className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
              <span>Xem mã QR</span>
            </Link>
          ) : isFull ? (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onBook(trip)}
              className="order-2 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-[#0F172A] transition hover:border-[#0F172A] hover:bg-slate-50 disabled:opacity-50 sm:order-1"
            >
              <TicketPlus className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
              <span>Vào hàng chờ</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onBook(trip)}
              className="order-2 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-50 sm:order-1"
            >
              <span>Đặt chỗ ngay</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
