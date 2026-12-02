"use client";

import type { FormEvent } from "react";
import { X } from "lucide-react";
import { formatTimeVN } from "@/lib/format";
import type { CoordinatorTrip } from "@/types/coordinator";

interface DemoReminderModalProps {
  open: boolean;
  trips: CoordinatorTrip[];
  tripId: string;
  onTripIdChange: (val: string) => void;
  reminderType: "WAITLIST_WARN_60" | "REMINDER_30";
  onReminderTypeChange: (val: "WAITLIST_WARN_60" | "REMINDER_30") => void;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function DemoReminderModal({
  open,
  trips,
  tripId,
  onTripIdChange,
  reminderType,
  onReminderTypeChange,
  submitting,
  onClose,
  onSubmit,
}: DemoReminderModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-black/5 pb-3">
          <h2 className="font-display text-lg font-bold text-[#191c1e]">
            Giả lập mốc nhắc lịch Demo
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-[#565E74] hover:bg-black/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
          <label className="block">
            <span className="text-xs font-bold text-[#565E74]">Chọn chuyến đang OPEN</span>
            <select
              value={tripId}
              onChange={(e) => onTripIdChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
            >
              {trips
                .filter((t) => t.status === "OPEN")
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {formatTimeVN(t.departureTime)} · {t.origin.name} → {t.destination.name}
                  </option>
                ))}
            </select>
          </label>

          <div className="space-y-2">
            <span className="text-xs font-bold text-[#565E74]">Loại mốc thông báo</span>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
              <input
                type="radio"
                name="demoType"
                checked={reminderType === "WAITLIST_WARN_60"}
                onChange={() => onReminderTypeChange("WAITLIST_WARN_60")}
                className="mt-0.5 accent-[#F37021]"
              />
              <div className="text-xs">
                <p className="font-bold text-[#191c1e]">T - 60 phút (WAITLIST_WARN_60)</p>
                <p className="text-[#565E74]">
                  Cảnh báo toàn bộ SV hàng chờ cân nhắc phương án dự phòng hoặc ra bến vớt chỗ.
                </p>
              </div>
            </label>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
              <input
                type="radio"
                name="demoType"
                checked={reminderType === "REMINDER_30"}
                onChange={() => onReminderTypeChange("REMINDER_30")}
                className="mt-0.5 accent-[#F37021]"
              />
              <div className="text-xs">
                <p className="font-bold text-[#191c1e]">T - 30 phút (REMINDER_30)</p>
                <p className="text-[#565E74]">
                  Nhắc giờ đón và hạn hủy miễn phạt cho toàn bộ SV đã có chỗ.
                </p>
              </div>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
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
              className="liquid-glass-orange rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting ? "Đang gửi..." : "Kích hoạt thông báo ngay"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
