"use client";

import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, ExternalLink, MapPin, ShieldCheck } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import type { AuthUser } from "@/lib/api";
import {
  buildDirectionsUrl,
  formatDateVN,
  formatTimeVN,
} from "@/lib/format";
import type { MyTicketItem } from "@/types/student";

export function BoardingPassModal({
  ticket,
  user,
  onClose,
}: {
  ticket: MyTicketItem | null;
  user: AuthUser;
  onClose: () => void;
}) {
  const directionsUrl = ticket
    ? buildDirectionsUrl(
        { name: ticket.tripInfo.origin, kind: "PICKUP_POINT" },
        { name: ticket.tripInfo.destination, kind: "CAMPUS" },
      )
    : "#";

  const vehicleText = ticket
    ? [
        ticket.tripInfo.vehicleCode ? `Xe ${ticket.tripInfo.vehicleCode}` : null,
        ticket.tripInfo.licensePlate || null,
      ]
        .filter(Boolean)
        .join(" | ")
    : "";

  return (
    <ModalDialog
      open={Boolean(ticket)}
      onClose={onClose}
      title="Thẻ lên xe F-BUS"
      subtitle="Xuất trình mã QR này cho Điều phối viên tại cửa xe"
      maxWidthClass="sm:w-[min(92vw,28rem)]"
      mobileFullScreen
    >
      {ticket && (
        <div className="flex flex-col gap-3.5">
          {/* Clean high-contrast boarding pass header (no pills, symmetric origin/destination) */}
          <div className="rounded-xl bg-[#0F172A] p-4 text-white">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 text-xs">
              <div className="flex items-center gap-2 font-mono font-bold">
                <span className="text-base text-white">
                  {formatTimeVN(ticket.tripInfo.departureTime)}
                </span>
                <span className="text-slate-500">|</span>
                <span className="text-slate-300">
                  {formatDateVN(ticket.tripInfo.departureTime)}
                </span>
              </div>

              {vehicleText && (
                <span className="font-mono text-xs font-bold text-[#F37021]">
                  {vehicleText}
                </span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Điểm đón
                </p>
                <p className="mt-0.5 truncate font-display text-base font-extrabold text-white">
                  {ticket.tripInfo.origin}
                </p>
              </div>

              <ArrowRight className="h-4 w-4 shrink-0 text-[#F37021]" aria-hidden="true" />

              <div className="min-w-0 text-right">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Điểm đến
                </p>
                <p className="mt-0.5 truncate font-display text-base font-extrabold text-white">
                  {ticket.tripInfo.destination}
                </p>
              </div>
            </div>
          </div>

          {/* Compact High-Contrast QR Box */}
          <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white px-5 py-4 text-center">
            <QRCodeSVG
              value={ticket.qrData || ticket.ticketCode}
              size={180}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#0F172A"
            />
            <p className="mt-3 font-mono text-xl font-extrabold tracking-wider text-[#0F172A]">
              {ticket.ticketCode}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {ticket.status === "WAITLISTED"
                  ? "Mã QR hàng chờ | Quét khi có ghế trống"
                  : ticket.status === "BOARDED"
                    ? "Vé đã điểm danh lên xe"
                    : "Quét trực tiếp tại cửa xe"}
              </span>
            </p>
          </div>

          {/* Compact Passenger & Vehicle Info */}
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs">
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-slate-500">Hành khách</span>
              <span className="font-semibold text-[#0F172A]">
                {user.fullName}
                {user.studentId ? ` | ${user.studentId}` : ""}
              </span>
            </div>
            {vehicleText && (
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-slate-500">Phương tiện</span>
                <span className="font-mono font-bold text-[#0F172A]">{vehicleText}</span>
              </div>
            )}
            <div className="flex items-center justify-between px-3.5 py-2.5">
              <span className="text-slate-500">Loại vé</span>
              <span className="font-semibold text-[#0F172A]">
                {ticket.bookingType === "SINGLE_TRIP" ? "Vé lượt (7.000đ)" : "Thẻ F-BUS"}
              </span>
            </div>
          </div>

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-[#0F172A] transition hover:border-[#F37021] hover:text-[#F37021]"
          >
            <MapPin className="h-3.5 w-3.5 text-[#F37021]" aria-hidden="true" />
            <span>Mở chỉ đường Google Maps</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      )}
    </ModalDialog>
  );
}
