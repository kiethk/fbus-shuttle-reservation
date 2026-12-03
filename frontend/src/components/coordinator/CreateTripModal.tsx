"use client";

import type { FormEvent } from "react";
import { AlertTriangle, X } from "lucide-react";
import {
  DEFAULT_TRIP_DURATION_MINS,
  findVehicleConflict,
  isSpareVehicleCode,
} from "@/lib/vehicleSchedule";
import type {
  CoordinatorCatalogRoute,
  CoordinatorCatalogVehicle,
  CoordinatorTrip,
  LocationItem,
} from "@/types/coordinator";

interface CreateTripModalProps {
  open: boolean;
  routes: CoordinatorCatalogRoute[];
  vehicles: CoordinatorCatalogVehicle[];
  existingTrips?: CoordinatorTrip[];
  activeLocations: LocationItem[];
  routeId: string;
  onRouteChange: (val: string) => void;
  vehicleId: string;
  onVehicleChange: (val: string) => void;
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
  routes,
  vehicles,
  existingTrips,
  activeLocations,
  routeId,
  onRouteChange,
  vehicleId,
  onVehicleChange,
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

  const selectedRoute = routes.find((r) => r.id === routeId) ?? null;
  const selectedVehicle = vehicles.find((v) => v.id === vehicleId) ?? null;
  const maxCapacity = selectedVehicle?.capacity ?? 100;
  const targetDuration = selectedRoute?.durationMins ?? DEFAULT_TRIP_DURATION_MINS;
  const selectedConflict = selectedVehicle
    ? findVehicleConflict(selectedVehicle.id, time, targetDuration, existingTrips, null)
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
              Tạo chuyến xe mới
            </h2>
            <p className="text-xs text-slate-500">
              Chọn tuyến chuẩn &amp; xe để tự động gán lộ trình đa trạm và sức chứa.
            </p>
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

        <form onSubmit={onSubmit} className="mt-4 space-y-3.5">
          <label className="block">
            <span className="text-xs font-bold text-slate-600">Tuyến F-BUS chuẩn</span>
            <select
              value={routeId}
              onChange={(e) => onRouteChange(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
            >
              <option value="">-- Chọn trạm đi / đến thủ công --</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} | {r.originName} → {r.destinationName} ({r.stopCount} trạm)
                </option>
              ))}
            </select>
          </label>

          {selectedRoute ? (
            <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-xs text-slate-700">
              <span className="font-mono font-bold text-[#2563EB]">{selectedRoute.code}</span>
              {" | "}
              <strong>{selectedRoute.originName}</strong> →{" "}
              <strong>{selectedRoute.destinationName}</strong> ({selectedRoute.stopCount} trạm)
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-bold text-slate-600">Điểm xuất phát</span>
                <select
                  required={!routeId}
                  value={originId}
                  onChange={(e) => onOriginChange(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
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
                  required={!routeId}
                  value={destId}
                  onChange={(e) => onDestChange(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
                >
                  {activeLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          <label className="block">
            <span className="text-xs font-bold text-slate-600">Phân công xe</span>
            <select
              value={vehicleId}
              onChange={(e) => onVehicleChange(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
            >
              <option value="">-- Tự động chọn xe đang rảnh --</option>
              {vehicles.map((v) => {
                const conflict = findVehicleConflict(v.id, time, targetDuration, existingTrips, null);
                const spareTag = isSpareVehicleCode(v.vehicleCode) ? " (Dự phòng)" : "";
                const statusTag = conflict
                  ? ` — Bận (${conflict.routeLabel} ${conflict.startHHMM}, trống sau ${conflict.freeAfterHHMM})`
                  : existingTrips
                    ? " — Đang rảnh"
                    : "";
                return (
                  <option key={v.id} value={v.id} disabled={Boolean(conflict)}>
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
                  Xe đang bận chuyến {selectedConflict.routeLabel} lúc {selectedConflict.startHHMM} (trống sau{" "}
                  {selectedConflict.freeAfterHHMM}). Hãy đổi giờ hoặc chọn Xe dự phòng (Xe 19 / Xe 20).
                </span>
              </p>
            )}
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block min-w-0">
              <span className="text-xs font-bold text-slate-600">Ngày &amp; Giờ chạy</span>
              <input
                type="datetime-local"
                required
                value={time}
                onChange={(e) => onTimeChange(e.target.value)}
                className="mt-1 h-10 w-full min-w-0 max-w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-bold text-slate-600">
                Sức chứa mở bán (tối đa {maxCapacity})
              </span>
              <input
                type="number"
                min={1}
                max={maxCapacity}
                required
                value={capacity}
                onChange={(e) => onCapacityChange(Math.min(maxCapacity, Number(e.target.value)))}
                className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(selectedConflict)}
              className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-50"
            >
              {submitting ? "Đang tạo..." : "Tạo chuyến mới"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
