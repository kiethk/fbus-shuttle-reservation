"use client";

import type { FormEvent } from "react";
import { AlertTriangle, ShieldAlert, X } from "lucide-react";
import { formatTimeVN } from "@/lib/format";
import {
  DEFAULT_TRIP_DURATION_MINS,
  findVehicleConflict,
  isSpareVehicleCode,
} from "@/lib/vehicleSchedule";
import type {
  CoordinatorCatalogVehicle,
  CoordinatorTrip,
  LocationItem,
} from "@/types/coordinator";

interface TripAuditEditDrawerProps {
  open: boolean;
  selectedTrip: CoordinatorTrip | null;
  activeLocations: LocationItem[];
  vehicles: CoordinatorCatalogVehicle[];
  existingTrips?: CoordinatorTrip[];
  editOriginId: string;
  onEditOriginChange: (val: string) => void;
  editDestId: string;
  onEditDestChange: (val: string) => void;
  editVehicleId: string;
  onEditVehicleChange: (val: string) => void;
  editTime: string;
  onEditTimeChange: (val: string) => void;
  editCapacity: number;
  onEditCapacityChange: (val: number) => void;
  editReason: string;
  onEditReasonChange: (val: string) => void;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function TripAuditEditDrawer({
  open,
  selectedTrip,
  activeLocations,
  vehicles,
  existingTrips,
  editOriginId,
  onEditOriginChange,
  editDestId,
  onEditDestChange,
  editVehicleId,
  onEditVehicleChange,
  editTime,
  onEditTimeChange,
  editCapacity,
  onEditCapacityChange,
  editReason,
  onEditReasonChange,
  submitting,
  onClose,
  onSubmit,
}: TripAuditEditDrawerProps) {
  if (!open || !selectedTrip) return null;

  const hasBoardedOnSelected = (selectedTrip.boardedCount ?? 0) > 0;
  const isSelectedEditable = selectedTrip.status === "OPEN";
  const resolvedVehicleId = editVehicleId || selectedTrip.vehicleId || "";
  const resolvedVehicle = vehicles.find((v) => v.id === resolvedVehicleId) ?? null;
  const maxCapacity = resolvedVehicle?.capacity ?? 100;
  const targetDuration = selectedTrip.routeDurationMins ?? DEFAULT_TRIP_DURATION_MINS;
  const selectedConflict = resolvedVehicleId
    ? findVehicleConflict(resolvedVehicleId, editTime, targetDuration, existingTrips, selectedTrip.id)
    : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs">
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#EA580C]">
              Điều chỉnh lịch chuyến
            </span>
            <h2 className="truncate font-display text-base font-extrabold text-[#0F172A]">
              {formatTimeVN(selectedTrip.departureTime)} | {selectedTrip.origin.name} →{" "}
              {selectedTrip.destination.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {!isSelectedEditable ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              Chuyến trạng thái <strong>{selectedTrip.status}</strong> đã khóa chỉnh sửa.
            </p>
          ) : (
            <form id="trip-audit-edit-form" onSubmit={onSubmit} className="space-y-4">
              {hasBoardedOnSelected && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Chuyến đã có <strong>{selectedTrip.boardedCount} SV lên xe</strong> — khóa sửa
                    Điểm đi, Điểm đến và Sức chứa (vẫn cho phép điều chỉnh giờ chạy hoặc đổi xe cùng/lớn sức chứa).
                  </span>
                </div>
              )}

              <label className="block">
                <span className="text-xs font-bold text-slate-600">Đổi xe (khi sự cố / thay xe)</span>
                <select
                  value={editVehicleId}
                  onChange={(e) => onEditVehicleChange(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
                >
                  <option value="">
                    Giữ nguyên ({selectedTrip.vehicleCode ? `Xe ${selectedTrip.vehicleCode}` : "chưa gán"})
                  </option>
                  {vehicles.map((v) => {
                    const notEnoughSeats = v.capacity < selectedTrip.confirmedCount;
                    const conflict = findVehicleConflict(
                      v.id,
                      editTime,
                      targetDuration,
                      existingTrips,
                      selectedTrip.id,
                    );
                    const spareTag = isSpareVehicleCode(v.vehicleCode) ? " (Dự phòng)" : "";
                    const statusTag = notEnoughSeats
                      ? " (Không đủ chỗ)"
                      : conflict
                        ? ` — Bận (${conflict.routeLabel} ${conflict.startHHMM})`
                        : existingTrips
                          ? " — Rảnh"
                          : "";
                    return (
                      <option
                        key={v.id}
                        value={v.id}
                        disabled={notEnoughSeats || Boolean(conflict)}
                      >
                        Xe {v.vehicleCode}
                        {spareTag} | {v.licensePlate} | {v.capacity} chỗ{statusTag}
                      </option>
                    );
                  })}
                </select>
                {selectedConflict && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-rose-600">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Xe bị trùng giờ với chuyến {selectedConflict.routeLabel} lúc {selectedConflict.startHHMM} (trống sau{" "}
                      {selectedConflict.freeAfterHHMM}).
                    </span>
                  </p>
                )}
              </label>

              <label className="block">
                <span className="text-xs font-bold text-slate-600">Điểm xuất phát</span>
                <select
                  value={editOriginId}
                  disabled={hasBoardedOnSelected}
                  onChange={(e) => onEditOriginChange(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB] disabled:bg-slate-100 disabled:text-slate-500"
                >
                  {activeLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold text-slate-600">Điểm đến</span>
                <select
                  value={editDestId}
                  disabled={hasBoardedOnSelected}
                  onChange={(e) => onEditDestChange(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB] disabled:bg-slate-100 disabled:text-slate-500"
                >
                  {activeLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block min-w-0">
                  <span className="text-xs font-bold text-slate-600">Giờ khởi hành</span>
                  <input
                    type="datetime-local"
                    required
                    value={editTime}
                    onChange={(e) => onEditTimeChange(e.target.value)}
                    className="mt-1 h-10 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-slate-600">
                    Sức chứa (tối đa {maxCapacity})
                  </span>
                  <input
                    type="number"
                    min={Math.max(1, selectedTrip.confirmedCount)}
                    max={maxCapacity}
                    required
                    disabled={hasBoardedOnSelected}
                    value={editCapacity}
                    onChange={(e) =>
                      onEditCapacityChange(Math.min(maxCapacity, Number(e.target.value)))
                    }
                    className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB] disabled:bg-slate-100 disabled:text-slate-500"
                  />
                </label>
              </div>
              <p className="text-[11px] text-slate-500">
                Tăng ghế sẽ tự đôn hàng chờ; không giảm dưới số vé đã xác nhận (
                <strong className="font-mono">{selectedTrip.confirmedCount}</strong>).
              </p>

              <label className="block">
                <span className="text-xs font-bold text-[#0F172A]">
                  Lý do chỉnh sửa <span className="text-rose-600">*</span>
                </span>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  maxLength={500}
                  placeholder="Vd: Đổi sang Xe 12 (45 chỗ) do xe 05 bảo trì đột xuất"
                  value={editReason}
                  onChange={(e) => onEditReasonChange(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
                />
              </label>
            </form>
          )}
        </div>

        {isSelectedEditable && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Đóng
            </button>
            <button
              type="submit"
              form="trip-audit-edit-form"
              disabled={submitting || Boolean(selectedConflict)}
              className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-50"
            >
              {submitting ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
