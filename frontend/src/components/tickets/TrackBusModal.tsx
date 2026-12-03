"use client";

import { GpsBusEmbedFrame } from "@/components/map/GpsBusEmbedFrame";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { formatDateVN, formatTimeVN } from "@/lib/format";
import type { MyTicketItem } from "@/types/student";

export function TrackBusModal({
  ticket,
  onClose,
}: {
  ticket: MyTicketItem | null;
  onClose: () => void;
}) {
  const statusLabel =
    ticket?.status === "BOARDED"
      ? "Đã lên xe"
      : ticket?.status === "CONFIRMED"
        ? "Đã đặt chỗ"
        : null;

  const subtitle = ticket
    ? `${ticket.tripInfo.origin} → ${ticket.tripInfo.destination} · ${formatTimeVN(ticket.tripInfo.departureTime)} (${formatDateVN(ticket.tripInfo.departureTime)})${statusLabel ? ` · ${statusLabel}` : ""}`
    : undefined;

  return (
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
          />
          <p className="text-xs text-slate-500">
            Bản đồ 3D đồng bộ trực tiếp tuyến xe, chặng Lên → Xuống và trạng thái vé của bạn. Bạn có thể bấm nút 2D/3D hoặc góc nhìn theo xe ngay trên bản đồ.
          </p>
        </div>
      )}
    </ModalDialog>
  );
}
