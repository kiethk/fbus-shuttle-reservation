"use client";

import { useEffect, useState } from "react";
import { BellRing, Clock, MapPin, Sparkles } from "lucide-react";
import {
  GpsBusEmbedFrame,
  type GpsBusPassengerProgress,
} from "@/components/map/GpsBusEmbedFrame";
import {
  ArrivalCelebrationModal,
  hasTicketCelebrated,
  markTicketCelebrated,
} from "@/components/tickets/ArrivalCelebrationModal";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { formatDateVN, formatTimeVN } from "@/lib/format";
import type { MyTicketItem } from "@/types/student";

function formatEtaVi(seconds: number | null | undefined): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 60) return "dưới 1 phút";
  return `khoảng ${Math.max(1, Math.round(seconds / 60))} phút`;
}

function formatDistanceVi(meters: number | null | undefined): string | null {
  if (meters == null || !Number.isFinite(meters) || meters < 0) return null;
  if (meters < 1000) return `${Math.max(10, Math.round(meters / 10) * 10)}m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function TrackBusModal({
  ticket,
  onClose,
}: {
  ticket: MyTicketItem | null;
  onClose: () => void;
}) {
  const [progress, setProgress] = useState<GpsBusPassengerProgress | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    setProgress(null);
    setShowCelebration(false);
  }, [ticket?.id]);

  const isBoarded = ticket?.status === "BOARDED";
  const isWaiting = ticket?.status === "CONFIRMED";
  const isArrived = Boolean(isBoarded && progress?.hasArrivedAtAlight);
  const isApproaching500m = Boolean(
    isBoarded &&
      !isArrived &&
      (progress?.isApproachingAlight ||
        (progress?.distanceToAlightMeters != null && progress.distanceToAlightMeters <= 500)),
  );

  useEffect(() => {
    if (!ticket?.id || !isArrived) return;
    if (hasTicketCelebrated(ticket.id)) return;
    markTicketCelebrated(ticket.id);
    setShowCelebration(true);
  }, [ticket?.id, isArrived]);

  const statusLabel =
    ticket?.status === "BOARDED"
      ? "Đã lên xe"
      : ticket?.status === "CONFIRMED"
        ? "Đã đặt chỗ"
        : null;

  const subtitle = ticket
    ? `${ticket.tripInfo.origin} → ${ticket.tripInfo.destination} · ${formatTimeVN(ticket.tripInfo.departureTime)} (${formatDateVN(ticket.tripInfo.departureTime)})${statusLabel ? ` · ${statusLabel}` : ""}`
    : undefined;

  const boardEta = formatEtaVi(progress?.etaToBoardSec);
  const alightEta = formatEtaVi(progress?.etaToAlightSec);
  const alightDist = formatDistanceVi(progress?.distanceToAlightMeters);

  return (
    <>
      <ModalDialog
        open={Boolean(ticket)}
        onClose={onClose}
        title={
          ticket?.tripInfo.vehicleCode
            ? `Theo dõi trực tiếp Xe ${ticket.tripInfo.vehicleCode}`
            : "Theo dõi xe F-BUS trực tiếp"
        }
        subtitle={subtitle}
        maxWidthClass="w-[min(96vw,56rem)]"
        mobileFullScreen
      >
        {ticket && (
          <div className="space-y-3">
            {isWaiting && progress && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs text-slate-700">
                <div className="flex items-center gap-2 font-semibold">
                  <Clock className="h-4 w-4 shrink-0 text-[#F37021]" aria-hidden="true" />
                  <span>
                    {progress.dispatchPhase === "STAGING_AT_ORIGIN"
                      ? "Xe đang chờ sẵn tại trạm đón — đúng giờ sẽ khởi hành."
                      : progress.dispatchPhase === "DEADHEAD_TO_ORIGIN"
                        ? "Xe đã rời bãi FPTU và đang di chuyển ra trạm đón."
                        : progress.dispatchPhase === "DEPOT_IDLE"
                          ? "Xe đang đỗ tại bãi FPTU, sẽ tự xuất bãi trước giờ đi."
                          : "Xe đang trên đường tới trạm đón của bạn."}
                  </span>
                </div>
                {boardEta && (
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-mono font-bold text-[#C2410C] ring-1 ring-orange-200">
                    Dự kiến tới trạm: {boardEta}
                  </span>
                )}
              </div>
            )}

            {isApproaching500m && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-300 bg-orange-100 px-3.5 py-2.5 text-xs font-bold text-[#9A3412]"
              >
                <div className="flex items-center gap-2">
                  <BellRing className="h-4 w-4 shrink-0 animate-bounce text-[#F37021]" aria-hidden="true" />
                  <span>
                    Sắp đến điểm đến ({progress?.alightStopName || ticket.tripInfo.destination})!
                    Vui lòng chuẩn bị hành lý xuống xe.
                  </span>
                </div>
                <span className="rounded-full bg-[#F37021] px-2.5 py-0.5 font-mono text-white">
                  Còn {alightDist ?? "< 500m"}
                  {alightEta ? ` · ${alightEta}` : ""}
                </span>
              </div>
            )}

            {isArrived && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>
                    Đã đến điểm xuống ({progress?.alightStopName || ticket.tripInfo.destination})!
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCelebration(true)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-[#F37021] px-3 text-xs font-bold text-white hover:bg-[#DC5F14]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xem chúc mừng</span>
                </button>
              </div>
            )}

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
              heightClass="h-[64dvh] min-h-[380px] sm:h-[500px]"
              onPassengerProgress={setProgress}
            />

            <p className="flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F37021]" aria-hidden="true" />
              <span>
                Bản đồ 3D đồng bộ trực tiếp tuyến xe, thời gian dự kiến đến trạm đón và cảnh báo
                khi cách điểm đến 500m.
              </span>
            </p>
          </div>
        )}
      </ModalDialog>

      {ticket && (
        <ArrivalCelebrationModal
          open={showCelebration}
          destinationName={progress?.alightStopName || ticket.tripInfo.destination}
          originName={progress?.boardStopName || ticket.tripInfo.origin}
          vehicleCode={ticket.tripInfo.vehicleCode}
          onClose={() => setShowCelebration(false)}
        />
      )}
    </>
  );
}
