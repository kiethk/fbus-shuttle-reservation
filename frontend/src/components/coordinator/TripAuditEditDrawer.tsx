"use client";

import type { FormEvent, RefObject } from "react";
import { Clock, ShieldAlert } from "lucide-react";
import { formatTimeVN } from "@/lib/format";
import type { CoordinatorTrip, LocationItem } from "@/types/coordinator";

interface TripAuditEditDrawerProps {
  panelRef: RefObject<HTMLElement | null>;
  selectedTrip: CoordinatorTrip | null;
  pickupLocations: LocationItem[];
  activeLocations: LocationItem[];
  editOriginId: string;
  onEditOriginChange: (val: string) => void;
  editDestId: string;
  onEditDestChange: (val: string) => void;
  editTime: string;
  onEditTimeChange: (val: string) => void;
  editCapacity: number;
  onEditCapacityChange: (val: number) => void;
  editReason: string;
  onEditReasonChange: (val: string) => void;
  submitting: boolean;
  onSubmit: (e: FormEvent) => void;
}

export function TripAuditEditDrawer({
  panelRef,
  selectedTrip,
  pickupLocations,
  activeLocations,
  editOriginId,
  onEditOriginChange,
  editDestId,
  onEditDestChange,
  editTime,
  onEditTimeChange,
  editCapacity,
  onEditCapacityChange,
  editReason,
  onEditReasonChange,
  submitting,
  onSubmit,
}: TripAuditEditDrawerProps) {
  const hasBoardedOnSelected = (selectedTrip?.boardedCount ?? 0) > 0;
  const isSelectedEditable = selectedTrip?.status === "OPEN";

  return (
    <aside ref={panelRef} className="scroll-mt-20 xl:col-span-4">
      <div className="liquid-glass rounded-2xl p-5 xl:sticky xl:top-24">
        <div className="flex items-center justify-between border-b border-black/5 pb-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#F37021]">
              Audit Log bắt buộc
            </span>
            <h2 className="font-display text-base font-bold text-[#191c1e]">
              {selectedTrip
                ? `Chỉnh sửa chuyến ${formatTimeVN(selectedTrip.departureTime)}`
                : "Chọn một chuyến để sửa"}
            </h2>
          </div>
          <Clock className="h-5 w-5 text-[#F37021]" />
        </div>

        {!selectedTrip ? (
          <p className="py-6 text-xs text-[#565E74]">
            Bấm <strong>Sửa chuyến</strong> trên thẻ bên trái để điều chỉnh giờ chạy, tuyến đường
            hoặc sức chứa.
          </p>
        ) : !isSelectedEditable ? (
          <p className="py-6 text-xs text-[#565E74]">
            Chuyến trạng thái <strong>{selectedTrip.status}</strong> đã khóa chỉnh sửa.
          </p>
        ) : (
          <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
            {hasBoardedOnSelected && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-[11px] text-amber-800">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Chuyến đã có <strong>{selectedTrip.boardedCount} SV lên xe</strong> — khóa chỉnh
                  sửa Điểm đón, Điểm đến & Sức chứa.
                </span>
              </div>
            )}

            <label className="block">
              <span className="text-[11px] font-bold text-[#565E74]">Điểm đón</span>
              <select
                value={editOriginId}
                disabled={hasBoardedOnSelected}
                onChange={(e) => onEditOriginChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/90 bg-white/80 px-3 py-2 text-xs font-semibold text-[#191c1e] focus:border-[#F37021] focus:outline-none disabled:border-slate-200/80 disabled:bg-slate-100/70 disabled:text-[#565E74]"
              >
                {pickupLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] font-bold text-[#565E74]">Điểm đến</span>
              <select
                value={editDestId}
                disabled={hasBoardedOnSelected}
                onChange={(e) => onEditDestChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/90 bg-white/80 px-3 py-2 text-xs font-semibold text-[#191c1e] focus:border-[#F37021] focus:outline-none disabled:border-slate-200/80 disabled:bg-slate-100/70 disabled:text-[#565E74]"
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
                <span className="text-[11px] font-bold text-[#565E74]">Giờ khởi hành</span>
                <input
                  type="datetime-local"
                  required
                  value={editTime}
                  onChange={(e) => onEditTimeChange(e.target.value)}
                  className="mt-1 w-full min-w-0 max-w-full rounded-xl border border-white/90 bg-white/80 px-3 py-2 text-xs font-semibold text-[#191c1e] focus:border-[#F37021] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-bold text-[#565E74]">Sức chứa (ghế)</span>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  disabled={hasBoardedOnSelected}
                  value={editCapacity}
                  onChange={(e) => onEditCapacityChange(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-white/90 bg-white/80 px-3 py-2 text-xs font-semibold text-[#191c1e] focus:border-[#F37021] focus:outline-none disabled:bg-slate-100/70"
                />
              </label>
            </div>
            <p className="text-[11px] text-[#565E74]">
              Tăng ghế tự đôn FIFO; không giảm dưới số vé đã xác nhận (
              {selectedTrip.confirmedCount}).
            </p>

            <label className="block">
              <span className="text-[11px] font-bold text-[#191c1e]">
                Lý do chỉnh sửa <span className="text-rose-600">*</span>
              </span>
              <textarea
                rows={3}
                required
                minLength={5}
                maxLength={500}
                placeholder="Vd: Đổi xe 35 chỗ do lượng sinh viên chờ cao"
                value={editReason}
                onChange={(e) => onEditReasonChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/90 bg-white/80 p-3 text-xs text-[#191c1e] placeholder:text-slate-400 focus:border-[#F37021] focus:outline-none"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => onEditReasonChange("")}
                disabled={submitting}
                className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#565E74] hover:bg-black/5 disabled:opacity-50"
              >
                Đặt lại
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="liquid-glass-orange liquid-shine rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {submitting ? "Đang lưu..." : "Lưu & Ghi Audit Log"}
              </button>
            </div>
          </form>
        )}
      </div>
    </aside>
  );
}
