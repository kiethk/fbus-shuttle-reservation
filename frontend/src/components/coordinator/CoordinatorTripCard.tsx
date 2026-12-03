"use client";

import Link from "next/link";
import {
  ClipboardList,
  Edit3,
  Plus,
  QrCode,
  Trash2,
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

  const metaParts: string[] = [];
  if (trip.routeCode) metaParts.push(trip.routeCode);
  if (trip.vehicleCode) metaParts.push(`Xe ${trip.vehicleCode}`);
  if (trip.licensePlate) metaParts.push(trip.licensePlate);
  metaParts.push(`${trip.capacity} chỗ`);
  if (trip.backup) metaParts.push("Xe tăng cường");

  const statusConfig = isBoarding
    ? { label: "Đang điểm danh", cls: "bg-orange-50 text-[#EA580C] border-orange-200" }
    : trip.status === "OPEN"
      ? trip.availableSeats === 0
        ? { label: "Kín chỗ", cls: "bg-amber-50 text-amber-800 border-amber-200" }
        : { label: "Đang mở", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" }
      : trip.status === "DEPARTED"
        ? { label: "Đã xuất bến", cls: "bg-slate-100 text-slate-600 border-slate-200" }
        : { label: "Đã hủy", cls: "bg-rose-50 text-rose-700 border-rose-200" };

  return (
    <article
      className={`fbus-card rounded-2xl p-4 sm:p-5 transition hover:border-slate-300 ${
        isSelected && highlightSelected ? "border-[#EA580C] ring-2 ring-[#EA580C]/15" : ""
      }`}
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Time + 1 status badge + route + pipe-separated vehicle meta */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-xl font-extrabold tracking-tight text-[#0F172A]">
              {formatTimeVN(trip.departureTime)}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusConfig.cls}`}
            >
              {isBoarding && (
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#EA580C]" />
              )}
              {statusConfig.label}
            </span>
            <span className="font-mono text-xs font-medium text-slate-500">
              {metaParts.join(" | ")}
            </span>
          </div>

          <h3 className="font-display text-[15px] font-bold text-[#0F172A]">
            {trip.origin.name}{" "}
            <span className="text-[#EA580C]" aria-hidden="true">
              →
            </span>{" "}
            {trip.destination.name}
          </h3>

          {/* Progress bar + plain bold occupancy count */}
          <div className="flex flex-wrap items-center gap-3 pt-0.5">
            <div className="h-1.5 w-36 overflow-hidden rounded-full bg-slate-100 sm:w-44">
              <div
                className={`h-full rounded-full transition-all ${
                  trip.status === "DEPARTED"
                    ? "bg-slate-400"
                    : trip.status === "CANCELLED"
                      ? "bg-rose-300"
                      : "bg-[#EA580C]"
                }`}
                style={{ width: `${fillPct}%` }}
              />
            </div>
            <span className="text-xs font-bold text-[#0F172A]">
              {isBoarding
                ? `Đã lên ${boarded}/${trip.confirmedCount} khách`
                : `Đã đặt ${trip.confirmedCount}/${trip.capacity} ghế`}
            </span>
            {trip.waitlistCount > 0 && (
              <span className="text-xs font-bold text-amber-700">
                | {trip.waitlistCount} hàng chờ
              </span>
            )}
          </div>
        </div>

        {/* Right: Uniform height action buttons */}
        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          {trip.status === "OPEN" && (
            <Link
              href={`/coordinator/trips/${trip.id}/boarding`}
              className={`inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-xs font-extrabold text-white transition sm:flex-none ${
                isBoarding
                  ? "bg-[#EA580C] hover:bg-[#DC5F14]"
                  : "bg-[#0F172A] hover:bg-slate-800"
              }`}
            >
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isBoarding ? "Điểm danh QR" : "Mở điểm danh"}</span>
            </Link>
          )}

          {trip.status === "OPEN" && trip.availableSeats === 0 && trip.waitlistCount > 0 && (
            <button
              type="button"
              disabled={submitting}
              onClick={() => onCreateBackup(trip)}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-orange-200 bg-orange-50 px-3.5 text-xs font-bold text-[#EA580C] transition hover:bg-orange-100 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tăng cường</span>
            </button>
          )}

          {trip.status === "DEPARTED" && (
            <Link
              href={`/coordinator/trips/${trip.id}/boarding`}
              className="inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-[#0F172A] transition hover:bg-slate-50"
            >
              <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xem đối soát</span>
            </Link>
          )}

          {trip.status === "OPEN" && (
            <>
              <button
                type="button"
                onClick={() => onSelectEdit(trip.id)}
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sửa</span>
              </button>

              <button
                type="button"
                onClick={() => onRequestCancel(trip)}
                aria-label="Hủy chuyến"
                title="Hủy chuyến"
                className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Hủy</span>
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
