"use client";

import type { FormEvent } from "react";
import { X } from "lucide-react";
import type { LocationItem } from "@/types/coordinator";

interface CreateTripModalProps {
  open: boolean;
  pickupLocations: LocationItem[];
  activeLocations: LocationItem[];
  originId: string;
  onOriginChange: (val: string) => void;
  destId: string;
  onDestChange: (val: string) => void;
  time: string;
  onTimeChange: (val: string) => void;
  capacity: number;
  onCapacityChange: (val: number) => void;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function CreateTripModal({
  open,
  pickupLocations,
  activeLocations,
  originId,
  onOriginChange,
  destId,
  onDestChange,
  time,
  onTimeChange,
  capacity,
  onCapacityChange,
  submitting,
  onClose,
  onSubmit,
}: CreateTripModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-black/5 pb-3">
          <h2 className="font-display text-lg font-bold text-[#191c1e]">Tạo chuyến xe mới</h2>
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
            <span className="text-xs font-bold text-[#565E74]">Điểm đón chuẩn</span>
            <select
              required
              value={originId}
              onChange={(e) => onOriginChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
            >
              {pickupLocations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-bold text-[#565E74]">Điểm đến</span>
            <select
              required
              value={destId}
              onChange={(e) => onDestChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
            >
              {activeLocations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-xs font-bold text-[#565E74]">Ngày & Giờ chạy</span>
              <input
                type="datetime-local"
                required
                value={time}
                onChange={(e) => onTimeChange(e.target.value)}
                className="mt-1 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </label>

            <label className="block">
              <span className="text-xs font-bold text-[#565E74]">Sức chứa (1–100)</span>
              <input
                type="number"
                min={1}
                max={100}
                required
                value={capacity}
                onChange={(e) => onCapacityChange(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#565E74] hover:bg-black/5"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="liquid-glass-orange rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting ? "Đang tạo..." : "Mở chuyến & Ghi Audit Log"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
