"use client";

import type { FormEvent } from "react";
import { X } from "lucide-react";
import { formatTimeVN } from "@/lib/format";
import type { CoordinatorTrip } from "@/types/coordinator";

interface CancelTripModalProps {
  trip: CoordinatorTrip | null;
  reason: string;
  onReasonChange: (val: string) => void;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function CancelTripModal({
  trip,
  reason,
  onReasonChange,
  submitting,
  onClose,
  onSubmit,
}: CancelTripModalProps) {
  if (!trip) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-black/5 pb-3">
          <h2 className="font-display text-lg font-bold text-rose-700">
            Xác nhận hủy chuyến {formatTimeVN(trip.departureTime)}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#565E74] hover:bg-black/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-3 text-xs text-[#565E74]">
          Toàn bộ vé <strong>CONFIRMED / WAITLISTED</strong> của chuyến{" "}
          <strong>
            {trip.origin.name} → {trip.destination.name}
          </strong>{" "}
          sẽ chuyển sang <strong>CANCELLED</strong> (không tính Strike) và gửi thông báo đồng loạt
          tới sinh viên.
        </p>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <label className="block">
            <span className="text-xs font-bold text-[#191c1e]">
              Lý do hủy chuyến <span className="text-rose-600">*</span>
            </span>
            <textarea
              rows={3}
              required
              minLength={5}
              maxLength={500}
              placeholder="Vd: Xe gặp sự cố kỹ thuật, gộp sang chuyến 08:00..."
              value={reason}
              onChange={(e) => onReasonChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#565E74] hover:bg-black/5"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? "Đang hủy..." : "Xác nhận hủy chuyến"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
