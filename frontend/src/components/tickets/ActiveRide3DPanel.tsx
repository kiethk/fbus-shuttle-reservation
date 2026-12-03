"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight,
  BellRing,
  Bus,
  ChevronDown,
  ChevronUp,
  Clock,
  Gauge,
  MapPin,
  Maximize2,
  QrCode,
  Radio,
  Sparkles,
} from "lucide-react";
import {
  GpsBusEmbedFrame,
  type GpsBusPassengerProgress,
  type GpsBusTelemetryVehicle,
} from "@/components/map/GpsBusEmbedFrame";
import {
  ArrivalCelebrationModal,
  hasTicketCelebrated,
  markTicketCelebrated,
} from "@/components/tickets/ArrivalCelebrationModal";
import { formatTimeVN } from "@/lib/format";
import type { MyTicketItem } from "@/types/student";

function formatEtaShort(seconds: number | null | undefined): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 60) return "dưới 1 phút";
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `khoảng ${mins} phút`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `khoảng ${hours} giờ ${rem} phút` : `khoảng ${hours} giờ`;
}

function formatMetersVi(meters: number | null | undefined): string | null {
  if (meters == null || !Number.isFinite(meters) || meters < 0) return null;
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)}m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function getWaitingPhaseLabel(progress: GpsBusPassengerProgress | null): string {
  if (!progress) return "Đã đặt chỗ · Đang đồng bộ xe";
  switch (progress.dispatchPhase) {
    case "DEPOT_IDLE":
      return "Xe đang tại bãi FPTU";
    case "DEADHEAD_TO_ORIGIN":
      return "Xe đang từ bãi FPTU ra trạm đón";
    case "STAGING_AT_ORIGIN":
      return "Xe đang chờ sẵn tại trạm đón";
    case "IN_SERVICE":
      return "Xe đang trên đường tới trạm đón";
    case "RETURNING_TO_DEPOT":
      return "Xe đang hoàn tất lượt về bãi";
    default:
      return "Đã đặt chỗ · Chờ xe xuất bến";
  }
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
  const [progress, setProgress] = useState<GpsBusPassengerProgress | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  const isBoarded = ticket.status === "BOARDED";
  const isWaiting = ticket.status === "CONFIRMED";

  const alightOrder = ticket.alightingStopOrder ?? null;
  const fallbackStopsRemaining =
    telemetry && alightOrder != null ? alightOrder - telemetry.currentStopOrder : null;
  const stopsRemainingToAlight = progress?.stopsRemainingToAlight ?? fallbackStopsRemaining;

  // GPS simulator advances telemetry.currentStopOrder to the *target* stop immediately upon
  // leaving the previous stop (e.g. currentStopOrder = 2 while heading to stop 2).
  // Therefore, trust progress.hasArrivedAtAlight when progress is available, and only infer
  // fallback arrival when telemetry is strictly *past* alightOrder.
  const isArrived =
    isBoarded &&
    (progress != null
      ? Boolean(progress.hasArrivedAtAlight)
      : fallbackStopsRemaining !== null && fallbackStopsRemaining < 0);

  const distanceToAlightMeters = progress?.distanceToAlightMeters ?? null;
  const isApproaching500m =
    isBoarded &&
    !isArrived &&
    (Boolean(progress?.isApproachingAlight) ||
      (distanceToAlightMeters !== null && distanceToAlightMeters <= 500));

  // Trigger celebratory fireworks modal ONCE per ticket upon arrival at destination
  useEffect(() => {
    if (!isArrived || !ticket.id) return;
    if (hasTicketCelebrated(ticket.id)) return;
    markTicketCelebrated(ticket.id);
    setShowCelebration(true);
  }, [isArrived, ticket.id]);

  const boardEtaText = formatEtaShort(progress?.etaToBoardSec ?? telemetry?.etaToNextStopSec);
  const boardDistText = formatMetersVi(progress?.distanceToBoardMeters);
  const depCountdownText = formatEtaShort(progress?.secondsUntilDeparture);

  const alightEtaText = formatEtaShort(progress?.etaToAlightSec ?? telemetry?.etaToNextStopSec);
  const alightDistText = formatMetersVi(distanceToAlightMeters);

  const displayOrigin = progress?.boardStopName || ticket.tripInfo.origin;
  const displayDestination = progress?.alightStopName || ticket.tripInfo.destination;

  return (
    <>
      <section
        aria-label={
          isBoarded
            ? "Hành trình đang diễn ra với bản đồ 3D theo xe"
            : "Theo dõi xe buýt sắp đến trạm đón"
        }
        className={`fbus-card-elevated overflow-hidden rounded-3xl border ${
          isBoarded ? "border-emerald-200/80" : "border-orange-200/80"
        }`}
      >
        {/* Top status bar */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5 ${
            isBoarded
              ? "bg-gradient-to-r from-emerald-50/90 via-white to-orange-50/60"
              : "bg-gradient-to-r from-orange-50/90 via-white to-slate-50/80"
          }`}
        >
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {isBoarded ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                  <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
                  Đã lên xe · Đang di chuyển
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F37021] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {getWaitingPhaseLabel(progress)}
                </span>
              )}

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
              <span className="truncate">{displayOrigin}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#F37021]" aria-hidden="true" />
              <span className="truncate text-[#EA580C]">{displayDestination}</span>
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

        {/* Waiting / Approaching 500m / Arrived live passenger strip */}
        {isWaiting ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-orange-100 bg-orange-50/70 px-4 py-2.5 text-xs text-slate-700 sm:px-5">
            <div className="flex min-w-0 items-center gap-2 font-semibold">
              <MapPin className="h-4 w-4 shrink-0 text-[#F37021]" aria-hidden="true" />
              <span className="truncate">
                Trạm đón của bạn: <strong className="text-[#0F172A]">{displayOrigin}</strong>
              </span>
            </div>

            <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#C2410C] ring-1 ring-orange-200">
              {progress?.dispatchPhase === "STAGING_AT_ORIGIN"
                ? depCountdownText
                  ? `Xe đang chờ tại trạm · Khởi hành sau ${depCountdownText}`
                  : "Xe đang chờ sẵn tại trạm đón"
                : boardEtaText
                  ? `Dự kiến đến trạm đón: ${boardEtaText}${boardDistText ? ` (${boardDistText})` : ""}`
                  : `Giờ xuất bến: ${formatTimeVN(ticket.tripInfo.departureTime)}`}
            </span>
          </div>
        ) : (
          <div
            role={isApproaching500m || isArrived ? "status" : undefined}
            className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs sm:px-5 ${
              isArrived
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : isApproaching500m
                  ? "border-orange-300 bg-orange-100/90 text-[#9A3412]"
                  : "border-slate-100 bg-slate-50/80 text-slate-700"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2 font-semibold">
              {isArrived ? (
                <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : isApproaching500m ? (
                <BellRing className="h-4 w-4 shrink-0 animate-bounce text-[#F37021]" aria-hidden="true" />
              ) : (
                <MapPin className="h-4 w-4 shrink-0 text-[#F37021]" aria-hidden="true" />
              )}
              <span className="truncate">
                {isApproaching500m ? (
                  <>
                    <strong className="text-[#C2410C]">Sắp đến điểm đến!</strong> Chuẩn bị xuống tại{" "}
                    <strong className="text-[#0F172A]">{displayDestination}</strong>
                  </>
                ) : (
                  <>
                    Điểm xuống dự tính:{" "}
                    <strong className="text-[#0F172A]">{displayDestination}</strong>
                  </>
                )}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-extrabold ${
                  isArrived
                    ? "bg-emerald-600 text-white"
                    : isApproaching500m
                      ? "bg-[#F37021] text-white"
                      : "bg-white text-slate-700 ring-1 ring-slate-200"
                }`}
              >
                {isArrived
                  ? "Đã đến điểm xuống"
                  : isApproaching500m
                    ? `Còn ${alightDistText ?? "< 500m"}${alightEtaText ? ` · ${alightEtaText}` : ""}`
                    : alightDistText || alightEtaText
                      ? `${alightDistText ? `Còn ${alightDistText}` : ""}${
                          alightDistText && alightEtaText ? " · " : ""
                        }${alightEtaText ?? ""}`
                      : stopsRemainingToAlight !== null
                        ? `Còn ${stopsRemainingToAlight} trạm`
                        : "Góc nhìn 3D theo xe"}
              </span>

              {isArrived && (
                <button
                  type="button"
                  onClick={() => setShowCelebration(true)}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-[#F37021] px-2.5 text-[11px] font-bold text-white transition hover:bg-[#DC5F14]"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>Xem chúc mừng</span>
                </button>
              )}
            </div>
          </div>
        )}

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
              onPassengerProgress={setProgress}
            />
          </div>
        )}
      </section>

      <ArrivalCelebrationModal
        open={showCelebration}
        destinationName={displayDestination}
        originName={displayOrigin}
        vehicleCode={ticket.tripInfo.vehicleCode}
        onClose={() => setShowCelebration(false)}
      />
    </>
  );
}
