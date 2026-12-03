"use client";

import { useState } from "react";
import {
  ArrowRight,
  BellRing,
  Bus,
  ChevronDown,
  ChevronUp,
  Gauge,
  MapPin,
  Maximize2,
  QrCode,
  Radio,
} from "lucide-react";
import {
  GpsBusEmbedFrame,
  type GpsBusTelemetryVehicle,
} from "@/components/map/GpsBusEmbedFrame";
import { formatTimeVN } from "@/lib/format";
import type { MyTicketItem } from "@/types/student";

function formatEtaShort(seconds: number | null | undefined): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 60) return "dưới 1 phút";
  return `khoảng ${Math.max(1, Math.round(seconds / 60))} phút`;
}

export function ActiveRide3DPanel({
  ticket,
  onOpenQr,
  onOpenFullScreen,
}: {
  ticket: MyTicketItem;
  onOpenQr: (ticket: MyTicketItem) => void;
  onOpenFullScreen: (ticket: MyTicketItem) => void;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [telemetry, setTelemetry] = useState<GpsBusTelemetryVehicle | null>(null);

  const alightOrder = ticket.alightingStopOrder ?? null;
  const stopsRemaining =
    telemetry && alightOrder != null ? alightOrder - telemetry.currentStopOrder : null;
  const isArrived = stopsRemaining !== null && stopsRemaining <= 0;
  const isApproaching = stopsRemaining !== null && stopsRemaining === 1;
  const etaText = formatEtaShort(telemetry?.etaToNextStopSec);

  return (
    <section
      aria-label="Hành trình đang diễn ra với bản đồ 3D bám đuôi xe"
      className="fbus-card-elevated overflow-hidden rounded-3xl border border-emerald-200/80"
    >
      {/* Top status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-emerald-50/90 via-white to-orange-50/60 px-4 py-3.5 sm:px-5">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
              <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
              Đã lên xe · Đang di chuyển
            </span>
            {ticket.tripInfo.vehicleCode && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#0F172A]">
                <Bus className="h-3 w-3 text-[#F37021]" aria-hidden="true" />
                Xe {ticket.tripInfo.vehicleCode}
              </span>
            )}
            {telemetry && (
              <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-slate-700">
                <Gauge className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {Math.round(telemetry.speedKmh)} km/h
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#0F172A] sm:text-sm">
            <span className="font-mono text-slate-500">
              {formatTimeVN(ticket.tripInfo.departureTime)}
            </span>
            <span className="truncate">{ticket.tripInfo.origin}</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#F37021]" aria-hidden="true" />
            <span className="truncate text-[#EA580C]">{ticket.tripInfo.destination}</span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenQr(ticket)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-[#F37021] hover:text-[#F37021]"
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xem mã QR</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenFullScreen(ticket)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-[#0F172A] hover:text-[#0F172A]"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Toàn màn hình</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-[#0F172A] px-3 text-xs font-bold text-white transition hover:bg-slate-800"
          >
            {collapsed ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mở bản đồ 3D</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thu gọn</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Approaching destination strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs sm:px-5 ${
          isApproaching || isArrived
            ? "border-orange-200 bg-orange-50 text-[#C2410C]"
            : "border-slate-100 bg-slate-50/80 text-slate-700"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 font-semibold">
          {isApproaching || isArrived ? (
            <BellRing className="h-4 w-4 shrink-0 animate-bounce text-[#F37021]" aria-hidden="true" />
          ) : (
            <MapPin className="h-4 w-4 shrink-0 text-[#F37021]" aria-hidden="true" />
          )}
          <span className="truncate">
            Điểm xuống dự tính: <strong className="text-[#0F172A]">{ticket.tripInfo.destination}</strong>
          </span>
        </div>

        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-extrabold ${
            isArrived
              ? "bg-emerald-600 text-white"
              : isApproaching
                ? "bg-[#F37021] text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-200"
          }`}
        >
          {isArrived
            ? "Đã tới điểm xuống"
            : isApproaching
              ? `Sắp tới điểm xuống! (còn 1 trạm${etaText ? ` · ${etaText}` : ""})`
              : stopsRemaining !== null
                ? `Còn ${stopsRemaining} trạm${etaText ? ` · trạm kế ${etaText}` : ""}`
                : "Góc nhìn 3D bám theo đuôi xe"}
        </span>
      </div>

      {/* Embedded 3D behind-the-bus chase map */}
      {!collapsed && (
        <div className="p-3 sm:p-4">
          <GpsBusEmbedFrame
            tripId={ticket.tripInfo.id}
            vehicleCode={ticket.tripInfo.vehicleCode ?? undefined}
            boardStop={ticket.boardingStopOrder ?? null}
            alightStop={ticket.alightingStopOrder ?? null}
            ticketStatus={ticket.status}
            source="live"
            theme="light"
            view="3d"
            follow
            heightClass="h-[380px] sm:h-[460px]"
            showTelemetryBar={false}
            onTelemetryUpdate={setTelemetry}
          />
        </div>
      )}
    </section>
  );
}
