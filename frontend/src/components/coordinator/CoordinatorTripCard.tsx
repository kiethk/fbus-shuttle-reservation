"use client";

import Link from "next/link";
import {
  ArrowRight,
  Bus,
  ClipboardList,
  Edit3,
  Plus,
  QrCode,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import { formatTimeVN } from "@/lib/format";
import type { CoordinatorTrip } from "@/types/coordinator";

interface CoordinatorTripCardProps {
  trip: CoordinatorTrip;
  isSelected: boolean;
  highlightSelected: boolean;
  submitting: boolean;
  onSelectEdit: (tripId: string) => void;
  onCreateBackup: (trip: CoordinatorTrip) => void;
  onRequestCancel: (trip: CoordinatorTrip) => void;
}

export function CoordinatorTripCard({
  trip,
  isSelected,
  highlightSelected,
  submitting,
  onSelectEdit,
  onCreateBackup,
  onRequestCancel,
}: CoordinatorTripCardProps) {
  const isBoarding = trip.status === "OPEN" && Boolean(trip.boardingOpenedAt);
  const boarded = trip.boardedCount ?? 0;
  const fillPct = Math.min(
    100,
    Math.round((trip.confirmedCount / Math.max(1, trip.capacity)) * 100),
  );

  return (
    <article
      className={`liquid-glass rounded-2xl p-5 transition-all hover:shadow-xl ${
        isSelected && highlightSelected ? "ring-2 ring-[#F37021]/60" : ""
      }`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Time & Route */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-2xl font-bold tracking-tight text-[#191c1e]">
              {formatTimeVN(trip.departureTime)}
            </span>

            {isBoarding ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-700">
                <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#F37021]" />
                ĐANG BOARDING
              </span>
            ) : trip.status === "OPEN" ? (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  trip.availableSeats === 0
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                {trip.availableSeats === 0
                  ? "OPEN · Kín chỗ"
                  : `OPEN · Còn ${trip.availableSeats} ghế`}
              </span>
            ) : trip.status === "DEPARTED" ? (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                DEPARTED
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                CANCELLED
              </span>
            )}

            {trip.backup && (
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700">
                <Sparkles className="h-3 w-3" />
                Xe tăng cường
              </span>
            )}

            {trip.vehicleCode && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-900/5 px-2 py-0.5 text-[11px] font-semibold text-[#565E74]">
                <Bus className="h-3 w-3" />
                {trip.vehicleCode} · {trip.capacity} chỗ
              </span>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#191c1e]">
            <span>{trip.origin.name}</span>
            <ArrowRight className="h-4 w-4 text-[#F37021]" />
            <span className="text-[#F37021]">{trip.destination.name}</span>
          </div>
          {trip.origin.addressNote && (
            <p className="mt-0.5 text-xs text-[#565E74]">{trip.origin.addressNote}</p>
          )}
        </div>

        {/* Capacity & Progress */}
        <div className="w-full space-y-1.5 lg:w-56">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-1 text-[#565E74]">
              <Users className="h-3.5 w-3.5" />
              {isBoarding
                ? `${boarded}/${trip.capacity} đã lên`
                : `${trip.confirmedCount}/${trip.capacity} đã đặt`}
            </span>
            <span className="text-[#F37021]">{trip.waitlistCount} chờ</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
            <div
              className={`h-full rounded-full transition-all ${
                trip.status === "DEPARTED"
                  ? "bg-slate-500"
                  : "bg-gradient-to-r from-orange-400 to-[#F37021]"
              }`}
              style={{ width: `${fillPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] text-[#565E74]">
            <span>Tỷ lệ lấp đầy {fillPct}%</span>
            <span>
              {isBoarding ? `Chưa lên: ${Math.max(0, trip.confirmedCount - boarded)}` : ""}
            </span>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {trip.status === "OPEN" && (
            <Link
              href={`/coordinator/trips/${trip.id}/boarding`}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                isBoarding
                  ? "liquid-glass-orange liquid-shine text-white"
                  : "bg-[#0F172A] text-white hover:bg-slate-800"
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{isBoarding ? "Vào điểm danh QR" : "Mở Boarding"}</span>
            </Link>
          )}

          {trip.status === "OPEN" && trip.availableSeats === 0 && trip.waitlistCount > 0 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => onCreateBackup(trip)}
              className="liquid-glass-subtle inline-flex items-center gap-1.5 rounded-xl border border-orange-200/80 bg-orange-50/70 px-3 py-2 text-xs font-bold text-[#F37021] hover:bg-orange-100/70 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tạo chuyến tăng cường</span>
            </button>
          )}

          {trip.status === "DEPARTED" && (
            <Link
              href={`/coordinator/trips/${trip.id}/boarding`}
              className="liquid-glass-subtle inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#0F172A] hover:bg-white"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Xem đối soát</span>
            </Link>
          )}
        </div>

        {trip.status === "OPEN" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectEdit(trip.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                isSelected
                  ? "border-[#F37021] bg-orange-50 text-[#F37021]"
                  : "border-slate-200/80 bg-white/70 text-[#191c1e] hover:bg-white"
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>{boarded > 0 ? "Sửa giờ (Khóa ghế)" : "Sửa chuyến"}</span>
            </button>

            <button
              type="button"
              onClick={() => onRequestCancel(trip)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hủy chuyến</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
