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
  const subtitle = ticket
    ? `${ticket.tripInfo.origin} → ${ticket.tripInfo.destination} · ${formatTimeVN(ticket.tripInfo.departureTime)} (${formatDateVN(ticket.tripInfo.departureTime)})`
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
            theme="light"
            view="3d"
            follow
            heightClass="h-[64dvh] min-h-[380px] sm:h-[500px]"
          />
          <p className="text-xs text-slate-500">
            Vị trí xe được cập nhật liên tục theo tuyến. Bạn có thể bấm nút 2D/3D hoặc góc nhìn theo xe ngay trên bản đồ.
          </p>
        </div>
      )}
    </ModalDialog>
  );
}
