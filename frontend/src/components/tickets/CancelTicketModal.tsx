"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Wallet } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { apiFetch } from "@/lib/api";
import { formatTimeVN, formatVnd } from "@/lib/format";
import type {
  CancelReservationResponse,
  MyTicketItem,
} from "@/types/student";

export function CancelTicketModal({
  ticket,
  onClose,
  onCancelled,
}: {
  ticket: MyTicketItem | null;
  onClose: () => void;
  onCancelled: (feedback: { type: "ok" | "warn"; text: string }) => Promise<void>;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    setCancelling(false);
  }, [ticket?.id]);

  function handleClose() {
    setError("");
    setCancelling(false);
    onClose();
  }

  const isConfirmed = ticket?.status === "CONFIRMED";
  const isLateCancel =
    isConfirmed &&
    Boolean(ticket?.cancelDeadline && new Date() > new Date(ticket.cancelDeadline));
  const paidAmount = ticket?.paidAmount ?? 0;
  const willRefundToWallet = isConfirmed && !isLateCancel && paidAmount > 0;

  async function handleConfirm() {
    if (!ticket) return;
    setError("");
    setCancelling(true);
    try {
      const res = await apiFetch<CancelReservationResponse>(
        `/api/reservations/${ticket.id}/cancel`,
        { method: "POST" },
      );

      if (res.strikeApplied) {
        window.dispatchEvent(new Event("fbus:user-updated"));
      }
      if (isConfirmed && paidAmount > 0 && !res.strikeApplied) {
        window.dispatchEvent(new Event("fbus:wallet-updated"));
      }

      const refundNote =
        isConfirmed && paidAmount > 0 && !res.strikeApplied
          ? ` Đã hoàn ${formatVnd(paidAmount)} vào Ví F-BUS.`
          : "";
      const promotedNote = res.promotedTicketCode
        ? ` (Đã tự động đôn vé ${res.promotedTicketCode})`
        : "";

      handleClose();
      await onCancelled({
        type: res.strikeApplied ? "warn" : "ok",
        text: `${res.message}.${refundNote}${promotedNote}`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hủy vé thất bại");
      setCancelling(false);
    }
  }

  const title =
    ticket?.status === "WAITLISTED"
      ? "Xác nhận rời hàng chờ"
      : ticket?.status === "PENDING_PAYMENT"
        ? "Hủy giữ chỗ chờ thanh toán"
        : "Xác nhận hủy vé F-BUS";

  return (
    <ModalDialog
      open={Boolean(ticket)}
      onClose={handleClose}
      title={title}
      subtitle={
        ticket
          ? `${ticket.ticketCode} · ${ticket.tripInfo.origin} → ${ticket.tripInfo.destination}`
          : undefined
      }
    >
      {ticket && (
        <div className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {isLateCancel ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-800">
              <p className="font-bold">Cảnh báo hủy muộn (sau mốc T-30 phút)</p>
              <p className="mt-1">
                Đã quá mốc{" "}
                <strong className="font-mono">
                  {formatTimeVN(ticket.cancelDeadline!)}
                </strong>
                . Nếu hủy lúc này, hệ thống sẽ cộng <strong>+1 Strike</strong> (đủ 3 Strike bị
                khóa đặt chỗ online 7 ngày)
                {paidAmount > 0 ? " và không hoàn tiền vé lượt vào Ví F-BUS." : "."}
              </p>
            </div>
          ) : willRefundToWallet ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-900">
              <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <p className="font-bold">
                  Hủy hợp lệ · Hoàn{" "}
                  <span className="font-mono">{formatVnd(paidAmount)}</span> vào Ví F-BUS
                </p>
                <p className="mt-1">
                  Bạn đang hủy trước mốc{" "}
                  <strong className="font-mono">
                    {ticket.cancelDeadline ? formatTimeVN(ticket.cancelDeadline) : "T-30p"}
                  </strong>
                  . Tiền vé sẽ được hoàn ngay vào Ví F-BUS và ghế được chuyển cho hàng chờ (#1).
                </p>
              </div>
            </div>
          ) : isConfirmed ? (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs leading-relaxed text-slate-700">
              Hủy miễn phạt trước mốc{" "}
              <strong className="font-mono">
                {ticket.cancelDeadline ? formatTimeVN(ticket.cancelDeadline) : "T-30p"}
              </strong>
              . Chỗ của bạn sẽ tự động đôn cho người đứng đầu hàng chờ (#1). Lưu ý tối đa 2 lần hủy
              trên cùng một chuyến.
            </div>
          ) : ticket.status === "PENDING_PAYMENT" ? (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs leading-relaxed text-slate-700">
              Vé này chưa thanh toán nên hủy giữ chỗ sẽ <strong>không bị tính Strike</strong> và
              nhường lại ghế ngay cho sinh viên khác.
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs leading-relaxed text-slate-700">
              Bạn sẽ rời khỏi hàng chờ của chuyến này (<strong>không bị tính Strike</strong>). Nếu
              đặt lại sau, bạn sẽ xếp ở cuối hàng chờ.
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="h-11 rounded-xl border border-slate-300 bg-white px-5 font-[family-name:var(--font-ui)] text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Giữ lại vé
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={handleConfirm}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-rose-600 px-5 font-[family-name:var(--font-ui)] text-sm font-bold text-white transition hover:bg-rose-700 disabled:opacity-60"
            >
              {cancelling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{cancelling ? "Đang hủy..." : "Xác nhận hủy"}</span>
            </button>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
