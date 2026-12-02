"use client";

import { QRCodeSVG } from "qrcode.react";
import { ArrowRight, ExternalLink, MapPin, ShieldCheck } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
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
        <div className="flex flex-col justify-between gap-5">
          {/* High-contrast header strip */}
          <div className="rounded-2xl bg-[#0F172A] p-5 text-white">
            <div className="flex items-center justify-between gap-2">
              <StatusBadge
                status={ticket.status}
                waitlistPosition={ticket.waitlistPosition}
              />
              <span className="font-mono text-xs font-bold text-slate-300">
                {formatDateVN(ticket.tripInfo.departureTime)}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-[family-name:var(--font-ui)] text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Khởi hành
                </p>
                <p className="font-display text-3xl font-extrabold text-white">
                  {formatTimeVN(ticket.tripInfo.departureTime)}
                </p>
                <p className="truncate text-sm font-semibold text-slate-200">
                  {ticket.tripInfo.origin}
                </p>
              </div>

              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F37021] text-white">
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>

              <div className="min-w-0 text-right">
                <p className="font-[family-name:var(--font-ui)] text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Điểm đến
                </p>
                <p className="mt-1 truncate font-display text-base font-extrabold text-[#F37021]">
                  {ticket.tripInfo.destination}
                </p>
              </div>
            </div>
          </div>

          {/* Static High-Contrast QR Box */}
          <div className="flex flex-col items-center rounded-3xl border-2 border-slate-200 bg-white px-6 py-6 text-center">
            <QRCodeSVG
              value={ticket.qrData || ticket.ticketCode}
              size={224}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#0F172A"
            />
            <p className="mt-4 font-mono text-2xl font-extrabold tracking-wider text-[#0F172A]">
              {ticket.ticketCode}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {ticket.status === "WAITLISTED"
                  ? "Mã QR hàng chờ · Quét khi Điều phối viên vớt ghế trống"
                  : ticket.status === "BOARDED"
                    ? "Vé đã điểm danh lên xe"
                    : "Mã QR hợp lệ · Quét trực tiếp tại cửa xe"}
              </span>
            </p>
          </div>

          {/* Student & Route Info */}
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-[#F8FAFC] text-xs">
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-slate-500">Hành khách</span>
              <span className="font-semibold text-[#0F172A]">{user.fullName}</span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-slate-500">MSSV</span>
              <span className="font-mono font-bold text-[#0F172A]">
                {user.studentId || user.email}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-3">
              <span className="text-slate-500">Loại vé</span>
              <span className="font-semibold text-[#0F172A]">
                {ticket.bookingType === "SINGLE_TRIP" ? "Vé lượt (7.000₫)" : "Thẻ F-BUS"}
              </span>
            </div>
          </div>

          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 font-[family-name:var(--font-ui)] text-sm font-bold text-[#0F172A] transition hover:border-[#F37021] hover:text-[#F37021]"
          >
            <MapPin className="h-4 w-4 text-[#F37021]" aria-hidden="true" />
            <span>Mở chỉ đường Google Maps</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      )}
    </ModalDialog>
  );
}
