"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Navigation,
  QrCode,
  Radio,
  ShieldCheck,
} from "lucide-react";
import { GpsBusEmbedFrame } from "@/components/map/GpsBusEmbedFrame";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { apiFetch, type AuthUser } from "@/lib/api";
import {
  buildDirectionsUrl,
  formatDateVN,
  formatTimeVN,
} from "@/lib/format";
import type { MyTicketItem } from "@/types/student";

type ModalStage = "qr" | "just_boarded" | "chase3d";

export function BoardingPassModal({
  ticket,
  user,
  onClose,
  onBoardedDetected,
}: {
  ticket: MyTicketItem | null;
  user: AuthUser;
  onClose: () => void;
  onBoardedDetected?: (updatedTicket: MyTicketItem) => void;
}) {
  const [stage, setStage] = useState<ModalStage>("qr");
  const [liveTicket, setLiveTicket] = useState<MyTicketItem | null>(ticket);
  const onBoardedRef = useRef(onBoardedDetected);
  onBoardedRef.current = onBoardedDetected;

  const ticketId = ticket?.id ?? null;
  const initialStatus = ticket?.status ?? null;

  useEffect(() => {
    setLiveTicket(ticket);
    setStage("qr");
  }, [ticketId, ticket]);

  // Poll every 2s while QR is open for CONFIRMED / WAITLISTED ticket to detect coordinator QR scan
  useEffect(() => {
    if (!ticketId || (initialStatus !== "CONFIRMED" && initialStatus !== "WAITLISTED")) {
      return;
    }

    let cancelled = false;
    let transitionTimer: number | null = null;

    const checkStatus = async () => {
      if (cancelled || document.visibilityState === "hidden") return;
      try {
        const res = await apiFetch<{ reservations?: MyTicketItem[] } | MyTicketItem[]>(
          "/api/reservations/my?tab=active",
        );
        if (cancelled) return;
        const list = Array.isArray(res) ? res : (res.reservations ?? []);
        const matched = list.find((item) => item.id === ticketId);
        if (matched && matched.status === "BOARDED") {
          setLiveTicket(matched);
          setStage("just_boarded");
          onBoardedRef.current?.(matched);
          transitionTimer = window.setTimeout(() => {
            if (!cancelled) {
              setStage("chase3d");
            }
          }, 1400);
        }
      } catch {
        // Non-fatal background check while showing QR
      }
    };

    const interval = window.setInterval(() => {
      void checkStatus();
    }, 2000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (transitionTimer !== null) {
        window.clearTimeout(transitionTimer);
      }
    };
  }, [ticketId, initialStatus]);

  const activeTicket = liveTicket ?? ticket;

  const directionsUrl = activeTicket
    ? buildDirectionsUrl(
        { name: activeTicket.tripInfo.origin, kind: "PICKUP_POINT" },
        { name: activeTicket.tripInfo.destination, kind: "CAMPUS" },
      )
    : "#";

  const vehicleText = activeTicket
    ? [
        activeTicket.tripInfo.vehicleCode ? `Xe ${activeTicket.tripInfo.vehicleCode}` : null,
        activeTicket.tripInfo.licensePlate || null,
      ]
        .filter(Boolean)
        .join(" | ")
    : "";

  const isChaseView = stage === "chase3d";

  return (
    <ModalDialog
      open={Boolean(activeTicket)}
      onClose={onClose}
      title={
        isChaseView
          ? `Hành trình 3D${activeTicket?.tripInfo.vehicleCode ? ` · Xe ${activeTicket.tripInfo.vehicleCode}` : ""}`
          : "Thẻ lên xe F-BUS"
      }
      subtitle={
        isChaseView
          ? `${activeTicket?.tripInfo.origin} → ${activeTicket?.tripInfo.destination} · Góc nhìn theo đuôi xe`
          : "Xuất trình mã QR này cho Điều phối viên tại cửa xe"
      }
      maxWidthClass={isChaseView ? "w-[min(96vw,56rem)]" : "sm:w-[min(92vw,28rem)]"}
      mobileFullScreen
    >
      {activeTicket && stage === "just_boarded" && (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-xl font-extrabold text-[#0F172A]">
            Điểm danh lên xe thành công!
          </h3>
          <p className="mt-1.5 text-sm text-slate-600">
            Đang chuyển sang bản đồ 3D bám theo đuôi{" "}
            <strong>
              {activeTicket.tripInfo.vehicleCode
                ? `Xe ${activeTicket.tripInfo.vehicleCode}`
                : "xe F-BUS"}
            </strong>{" "}
            tới <strong>{activeTicket.tripInfo.destination}</strong>...
          </p>
        </div>
      )}

      {activeTicket && stage === "chase3d" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
              <Radio className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
              Đã lên xe · Đang hướng tới {activeTicket.tripInfo.destination}
            </span>
            <button
              type="button"
              onClick={() => setStage("qr")}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100"
            >
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xem lại mã QR</span>
            </button>
          </div>

          <GpsBusEmbedFrame
            tripId={activeTicket.tripInfo.id}
            vehicleCode={activeTicket.tripInfo.vehicleCode ?? undefined}
            boardStop={activeTicket.boardingStopOrder ?? null}
            alightStop={activeTicket.alightingStopOrder ?? null}
            ticketStatus={activeTicket.status}
            source="live"
            theme="light"
            view="3d"
            follow
            heightClass="h-[62dvh] min-h-[380px] sm:h-[500px]"
          />
        </div>
      )}

      {activeTicket && stage === "qr" && (
        <div className="flex flex-col gap-3.5">
          {/* Clean high-contrast boarding pass header */}
          <div className="rounded-xl bg-[#0F172A] p-4 text-white">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 text-xs">
              <div className="flex items-center gap-2 font-mono font-bold">
                <span className="text-base text-white">
                  {formatTimeVN(activeTicket.tripInfo.departureTime)}
                </span>
                <span className="text-slate-500">|</span>
                <span className="text-slate-300">
                  {formatDateVN(activeTicket.tripInfo.departureTime)}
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
                  {activeTicket.tripInfo.origin}
                </p>
              </div>

              <ArrowRight className="h-4 w-4 shrink-0 text-[#F37021]" aria-hidden="true" />

              <div className="min-w-0 text-right">
                <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Điểm đến
                </p>
                <p className="mt-0.5 truncate font-display text-base font-extrabold text-white">
                  {activeTicket.tripInfo.destination}
                </p>
              </div>
            </div>
          </div>

          {/* Compact High-Contrast QR Box */}
          <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white px-5 py-4 text-center">
            <QRCodeSVG
              value={activeTicket.qrData || activeTicket.ticketCode}
              size={180}
              level="M"
              bgColor="#FFFFFF"
              fgColor="#0F172A"
            />
            <p className="mt-3 font-mono text-xl font-extrabold tracking-wider text-[#0F172A]">
              {activeTicket.ticketCode}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {activeTicket.status === "WAITLISTED"
                  ? "Mã QR hàng chờ · Tự chuyển 3D khi được quét lên xe"
                  : activeTicket.status === "BOARDED"
                    ? "Vé đã điểm danh lên xe"
                    : "Quét tại cửa xe · Tự mở bản đồ 3D theo đuôi xe"}
              </span>
            </p>
          </div>

          {activeTicket.status === "BOARDED" && (
            <button
              type="button"
              onClick={() => setStage("chase3d")}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F37021] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14]"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              <span>Mở bản đồ 3D theo đuôi xe</span>
            </button>
          )}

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
                {activeTicket.bookingType === "SINGLE_TRIP" ? "Vé lượt (7.000đ)" : "Thẻ F-BUS"}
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
