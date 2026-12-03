"use client";

import {
  CalendarX2,
  Clock,
  CreditCard,
  Loader2,
  Navigation,
  QrCode,
} from "lucide-react";
import { getStatusLabel } from "@/components/ui/StatusBadge";
import { useCountdown } from "@/hooks/useCountdown";
import { formatDateVN, formatTimeVN, formatVnd } from "@/lib/format";
import type { MyTicketItem } from "@/types/student";

function buildTripMeta(ticket: MyTicketItem): string {
  const parts: string[] = [];
  if (ticket.tripInfo.vehicleCode) {
    parts.push(`Xe ${ticket.tripInfo.vehicleCode}`);
  }
  if (ticket.tripInfo.licensePlate) {
    parts.push(ticket.tripInfo.licensePlate);
  }
  if (ticket.bookingType === "SINGLE_TRIP") {
    parts.push(`Vé lượt ${formatVnd(ticket.paidAmount || 7000)}`);
  } else if (ticket.entryType === "WALK_IN") {
    parts.push("Lên xe trực tiếp");
  } else {
    parts.push("Thẻ F-BUS");
  }
  return parts.join(" | ");
}

function getTripPhaseText(ticket: MyTicketItem): string | null {
  const phase = ticket.tripInfo.tripPhase;
  if (!phase) return null;
  if (phase === "BOARDING") return "Đang điểm danh";
  if (phase === "IN_TRANSIT") {
    const stopOrder = ticket.tripInfo.currentBoardingStopOrder;
    return stopOrder && stopOrder > 1 ? `Xe đang qua trạm ${stopOrder}` : "Xe đang chạy";
  }
  if (phase === "COMPLETED") return "Chuyến đã hoàn thành";
  if (phase === "CANCELLED") return "Chuyến đã hủy";
  return null;
}

export function TicketCard({
  ticket,
  tab,
  payingId,
  onOpenQr,
  onOpenCancel,
  onPayPending,
  onTrackBus,
}: {
  ticket: MyTicketItem;
  tab: "active" | "history";
  payingId: string | null;
  onOpenQr: (ticket: MyTicketItem) => void;
  onOpenCancel: (ticket: MyTicketItem) => void;
  onPayPending: (ticket: MyTicketItem) => void;
  onTrackBus?: (ticket: MyTicketItem) => void;
}) {
  const isPendingPayment =
    tab === "active" && ticket.status === "PENDING_PAYMENT";
  const isPrimary =
    tab === "active" &&
    (ticket.status === "CONFIRMED" || ticket.status === "BOARDED");
  const isBoardedActive = tab === "active" && ticket.status === "BOARDED";
  const isWaitlisted = tab === "active" && ticket.status === "WAITLISTED";
  const showCancel =
    tab === "active" && ticket.canCancel && ticket.status !== "BOARDED";
  const isPaying = payingId === ticket.id;
  const tripPhaseText = getTripPhaseText(ticket);
  const hasLaterStopTime = Boolean(
    ticket.tripInfo.routeDepartureTime &&
      formatTimeVN(ticket.tripInfo.routeDepartureTime) !==
        formatTimeVN(ticket.tripInfo.departureTime),
  );

  const countdown = useCountdown(
    isPendingPayment ? ticket.paymentExpiresAt : null,
  );

  const metaLine = buildTripMeta(ticket);

  const footerNote = isPendingPayment
    ? "Vé lượt 7.000₫ đang giữ ghế tạm thời. Thanh toán chuyển khoản QR trước khi hết giờ để nhận mã QR lên xe."
    : isPrimary && ticket.status === "BOARDED"
      ? "Bạn đã hoàn tất điểm danh lên xe cho chuyến này."
      : isWaitlisted
        ? "Tự động đôn lên Có chỗ khi có sinh viên hủy vé, hoặc mang mã QR vớt ghế tại bến."
        : null;

  const cardSurface = isPendingPayment
    ? "rounded-2xl border border-amber-300 bg-amber-50/40"
    : isPrimary
      ? "fbus-card-elevated rounded-2xl"
      : "fbus-card rounded-2xl transition hover:border-slate-300";

  const railColor = isPendingPayment
    ? "border-amber-400"
    : tab === "history"
      ? "border-slate-300"
      : "border-[#2563EB]/75";

  const startDotColor = isPendingPayment
    ? "bg-amber-500"
    : tab === "history"
      ? "bg-slate-400"
      : "bg-[#2563EB]";

  const endDotColor = tab === "history" ? "bg-slate-400" : "bg-[#EA580C]";

  return (
    <article className={`${cardSurface} p-5`}>
      {/* Top metadata row: 1 status badge + plain pipe-separated code & date */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
          <span>
            Trạng thái:{" "}
            <strong className="font-semibold text-[#0F172A]">
              {getStatusLabel(ticket.status, ticket.waitlistPosition)}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            |
          </span>
          <span>
            Mã vé:{" "}
            <strong className="font-mono font-bold text-[#0F172A]">
              {ticket.ticketCode}
            </strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">
            |
          </span>
          <span className="font-mono font-medium text-slate-600">
            {formatDateVN(ticket.tripInfo.departureTime)}
          </span>
          {metaLine && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span className="font-medium text-slate-600">{metaLine}</span>
            </>
          )}
          {tripPhaseText && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                |
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                {tripPhaseText}
              </span>
            </>
          )}
        </div>

        {isPendingPayment && ticket.paymentExpiresAt && (
          <span
            className={`inline-flex items-center gap-1 font-mono text-xs font-bold ${
              countdown.isExpired ? "text-rose-700" : "text-amber-800"
            }`}
          >
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {countdown.isExpired
              ? "Đã hết hạn giữ chỗ"
              : `Còn ${countdown.formatted}`}
          </span>
        )}
      </div>

      {/* Main content: Vertical transit timeline (left) + equal-height actions (right) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          {/* Origin stop */}
          <div className="flex items-center gap-3">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${startDotColor}`}
              aria-hidden="true"
            />
            <span className="w-14 shrink-0 font-display text-lg font-extrabold tracking-tight text-[#0F172A]">
              {formatTimeVN(ticket.tripInfo.departureTime)}
            </span>
            <div className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-[#0F172A]">
                {ticket.tripInfo.origin}
              </span>
              {hasLaterStopTime && ticket.tripInfo.routeDepartureTime && (
                <span className="block text-[11px] text-slate-500">
                  Xuất phát từ trạm đầu lúc {formatTimeVN(ticket.tripInfo.routeDepartureTime)}
                </span>
              )}
            </div>
          </div>

          {/* Vertical rail */}
          <div className={`ml-[4px] h-4 border-l-2 ${railColor}`} aria-hidden="true" />

          {/* Destination stop */}
          <div className="flex items-center gap-3">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${endDotColor}`}
              aria-hidden="true"
            />
            <span
              className="w-14 shrink-0 text-[11px] font-semibold text-slate-400"
              aria-hidden="true"
            >
              Điểm đến
            </span>
            <span className="truncate text-sm font-bold text-[#0F172A]">
              {ticket.tripInfo.destination}
            </span>
          </div>
        </div>

        {/* Action buttons — consistent h-10 width & radius */}
        {tab === "active" && (
          <div className="flex shrink-0 flex-row gap-2 sm:w-48 sm:flex-col">
            {isPendingPayment ? (
              <button
                type="button"
                disabled={isPaying || countdown.isExpired}
                onClick={() => onPayPending(ticket)}
                className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 font-[family-name:var(--font-ui)] text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-60 sm:w-full sm:flex-none"
              >
                {isPaying ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {isPaying
                    ? "Đang mở..."
                    : countdown.isExpired
                      ? "Hết hạn"
                      : "Thanh toán 7.000₫"}
                </span>
              </button>
            ) : isBoardedActive ? (
              <>
                {onTrackBus && (
                  <button
                    type="button"
                    onClick={() => onTrackBus(ticket)}
                    className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 font-[family-name:var(--font-ui)] text-xs font-extrabold text-white transition hover:bg-slate-800 sm:w-full sm:flex-none"
                  >
                    <Navigation className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                    <span>Theo dõi</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenQr(ticket)}
                  className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-slate-600 transition hover:border-slate-300 hover:text-[#0F172A] sm:w-full sm:flex-none"
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>Xem mã QR</span>
                </button>
              </>
            ) : isPrimary ? (
              <>
                <button
                  type="button"
                  onClick={() => onOpenQr(ticket)}
                  className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 font-[family-name:var(--font-ui)] text-xs font-extrabold text-white transition hover:bg-[#DC5F14] sm:w-full sm:flex-none"
                >
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  <span>Mở thẻ QR lên xe</span>
                </button>
                {onTrackBus && (
                  <button
                    type="button"
                    onClick={() => onTrackBus(ticket)}
                    className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-[#0F172A] transition hover:border-[#F37021] hover:text-[#F37021] sm:w-full sm:flex-none"
                  >
                    <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Theo dõi</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => onOpenQr(ticket)}
                className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-[#0F172A] transition hover:border-[#EA580C] hover:text-[#EA580C] sm:w-full sm:flex-none"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                <span>Xem mã QR</span>
              </button>
            )}

            {showCancel && (
              <button
                type="button"
                onClick={() => onOpenCancel(ticket)}
                className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 sm:w-full sm:flex-none"
              >
                <CalendarX2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isPendingPayment
                    ? "Hủy giữ chỗ"
                    : isWaitlisted
                      ? "Hủy hàng chờ"
                      : "Hủy vé"}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Subtle footer note */}
      {footerNote && (
        <p
          className={`mt-4 border-t pt-3 text-xs ${
            isPendingPayment
              ? "border-amber-200/80 text-amber-900"
              : "border-slate-100 text-slate-500"
          }`}
        >
          {footerNote}
        </p>
      )}
    </article>
  );
}
