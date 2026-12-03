"use client";

import {
  ArrowRight,
  Bus,
  CalendarX2,
  Clock,
  CreditCard,
  Loader2,
  QrCode,
  Wallet,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useCountdown } from "@/hooks/useCountdown";
import { formatDateVN, formatTimeVN, formatVnd } from "@/lib/format";
import type { MyTicketItem } from "@/types/student";

export function TicketCard({
  ticket,
  tab,
  payingId,
  onOpenQr,
  onOpenCancel,
  onPayPending,
}: {
  ticket: MyTicketItem;
  tab: "active" | "history";
  payingId: string | null;
  onOpenQr: (ticket: MyTicketItem) => void;
  onOpenCancel: (ticket: MyTicketItem) => void;
  onPayPending: (ticket: MyTicketItem) => void;
}) {
  const isPendingPayment = ticket.status === "PENDING_PAYMENT";
  const isPrimary = ticket.status === "CONFIRMED" || ticket.status === "BOARDED";
  const showCancel =
    tab === "active" && ticket.canCancel && ticket.status !== "BOARDED";
  const isPaying = payingId === ticket.id;

  const countdown = useCountdown(
    isPendingPayment ? ticket.paymentExpiresAt : null,
  );

  // Highlighted PENDING_PAYMENT card
  if (tab === "active" && isPendingPayment) {
    return (
      <article className="fbus-card rounded-2xl border-amber-300 bg-amber-50/45 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status="PENDING_PAYMENT" />
              <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[#0F172A]">
                {ticket.ticketCode}
              </span>
              {(ticket.tripInfo.vehicleCode || ticket.tripInfo.licensePlate) && (
                <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
                  <Bus className="h-3 w-3" aria-hidden="true" />
                  {ticket.tripInfo.vehicleCode ? `Xe ${ticket.tripInfo.vehicleCode}` : "F-BUS"}
                  {ticket.tripInfo.licensePlate ? ` · ${ticket.tripInfo.licensePlate}` : ""}
                </span>
              )}
              {ticket.paymentExpiresAt && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs font-bold ${
                    countdown.isExpired
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-amber-300 bg-white text-amber-900"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {countdown.isExpired
                    ? "Đã hết hạn giữ chỗ"
                    : `Còn ${countdown.formatted}`}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="font-display text-2xl font-extrabold text-[#0F172A]">
                {formatTimeVN(ticket.tripInfo.departureTime)}
              </span>
              <span className="font-display text-base font-bold text-[#0F172A]">
                {ticket.tripInfo.origin}{" "}
                <span className="text-[#F37021]">→</span> {ticket.tripInfo.destination}
              </span>
              <span className="font-mono text-xs text-slate-500">
                {formatDateVN(ticket.tripInfo.departureTime)}
              </span>
            </div>

            <p className="text-xs text-amber-900">
              Vé lượt <strong className="font-mono">7.000₫</strong> đang giữ ghế tạm thời. Thanh
              toán chuyển khoản QR trước khi hết giờ để nhận mã QR lên xe.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0">
            <button
              type="button"
              disabled={isPaying || countdown.isExpired}
              onClick={() => onPayPending(ticket)}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#F37021] px-5 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
            >
              {isPaying ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CreditCard className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isPaying
                  ? "Đang mở thanh toán..."
                  : countdown.isExpired
                    ? "Hết hạn giữ chỗ"
                    : "Thanh toán 7.000₫"}
              </span>
            </button>

            {showCancel && (
              <button
                type="button"
                onClick={() => onOpenCancel(ticket)}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <CalendarX2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hủy giữ chỗ</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  // Featured CONFIRMED / BOARDED active ticket card
  if (tab === "active" && isPrimary) {
    return (
      <article className="fbus-card-elevated rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={ticket.status} />
              <span className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-0.5 font-mono text-xs font-bold text-[#0F172A]">
                {ticket.ticketCode}
              </span>
              <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-xs font-medium text-slate-600">
                {formatDateVN(ticket.tripInfo.departureTime)}
              </span>
              {ticket.bookingType === "SINGLE_TRIP" ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#F37021]">
                  <Wallet className="h-3 w-3" aria-hidden="true" />
                  Vé lượt · {formatVnd(ticket.paidAmount || 7000)}
                </span>
              ) : (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-[family-name:var(--font-ui)] text-[11px] font-semibold text-slate-600">
                  {ticket.entryType === "WALK_IN" ? "Walk-in" : "Thẻ F-BUS"}
                </span>
              )}
              {(ticket.tripInfo.vehicleCode || ticket.tripInfo.licensePlate) && (
                <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
                  <Bus className="h-3 w-3" aria-hidden="true" />
                  {ticket.tripInfo.vehicleCode ? `Xe ${ticket.tripInfo.vehicleCode}` : "F-BUS"}
                  {ticket.tripInfo.licensePlate ? ` · ${ticket.tripInfo.licensePlate}` : ""}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div>
                <p className="font-[family-name:var(--font-ui)] text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Giờ chạy
                </p>
                <p className="font-display text-3xl font-extrabold tracking-tight text-[#0F172A]">
                  {formatTimeVN(ticket.tripInfo.departureTime)}
                </p>
              </div>

              <div className="h-10 w-px bg-slate-200" aria-hidden="true" />

              <div className="min-w-0">
                <p className="font-[family-name:var(--font-ui)] text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Tuyến đường
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-2 font-display text-base font-bold text-[#0F172A]">
                  <span>{ticket.tripInfo.origin}</span>
                  <ArrowRight className="h-4 w-4 text-[#F37021]" aria-hidden="true" />
                  <span className="text-[#F37021]">{ticket.tripInfo.destination}</span>
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-500">
              {ticket.status === "BOARDED"
                ? "Bạn đã hoàn tất điểm danh lên xe cho chuyến này."
                : ticket.cancelDeadline
                  ? `Hủy miễn phạt trước ${formatTimeVN(ticket.cancelDeadline)}${
                      (ticket.paidAmount ?? 0) > 0
                        ? ` (hoàn ${formatVnd(ticket.paidAmount!)} vào Ví F-BUS)`
                        : ""
                    }.`
                  : "Vé đã được xác nhận."}
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col lg:w-52 lg:shrink-0">
            <button
              type="button"
              onClick={() => onOpenQr(ticket)}
              className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#F37021] px-5 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14]"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Mở thẻ QR lên xe</span>
            </button>

            {showCancel && (
              <button
                type="button"
                onClick={() => onOpenCancel(ticket)}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <CalendarX2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hủy vé</span>
              </button>
            )}
          </div>
        </div>
      </article>
    );
  }

  // Compact card for WAITLISTED & History tickets
  return (
    <article className="fbus-card rounded-2xl p-5 transition hover:border-slate-300">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge
              status={ticket.status}
              waitlistPosition={ticket.waitlistPosition}
            />
            <span className="font-mono text-xs font-bold text-slate-600">
              {ticket.ticketCode}
            </span>
            {ticket.bookingType === "SINGLE_TRIP" && (
              <span className="rounded-full bg-orange-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#F37021]">
                Vé lượt
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-display text-xl font-extrabold text-[#0F172A]">
              {formatTimeVN(ticket.tripInfo.departureTime)}
            </span>
            <span className="font-display text-sm font-bold text-slate-800">
              {ticket.tripInfo.origin} → {ticket.tripInfo.destination}
            </span>
            <span className="font-mono text-xs text-slate-500">
              {formatDateVN(ticket.tripInfo.departureTime)}
            </span>
          </div>

          {ticket.status === "WAITLISTED" && (
            <p className="text-xs text-slate-500">
              Tự động đôn lên Có chỗ khi có sinh viên hủy vé, hoặc mang mã QR vớt ghế tại bến.
            </p>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {tab === "active" && (
            <button
              type="button"
              onClick={() => onOpenQr(ticket)}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-[#0F172A] transition hover:border-[#F37021] hover:text-[#F37021]"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Xem QR</span>
            </button>
          )}

          {showCancel && (
            <button
              type="button"
              onClick={() => onOpenCancel(ticket)}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <CalendarX2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hủy hàng chờ</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
