"use client";

import type { RosterResponse } from "@/types/coordinator";

interface ReconciliationBarProps {
  roster: RosterResponse;
  isBoardingOpen: boolean;
  isDeparted: boolean;
  boardedCount: number;
  pendingCount: number;
  availableSeats: number;
  boardedPct: number;
  pendingPct: number;
}

export function ReconciliationBar({
  roster,
  isBoardingOpen,
  isDeparted,
  boardedCount,
  pendingCount,
  availableSeats,
  boardedPct,
  pendingPct,
}: ReconciliationBarProps) {
  const vehicleMeta = [
    roster.trip.vehicleCode ? `Xe ${roster.trip.vehicleCode}` : null,
    roster.trip.licensePlate ?? null,
    `${roster.trip.capacity} chỗ`,
  ]
    .filter(Boolean)
    .join(" | ");

  return (
    <section className="fbus-card rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
              isDeparted
                ? "border-slate-200 bg-slate-100 text-slate-600"
                : isBoardingOpen
                  ? "border-orange-200 bg-orange-50 text-[#EA580C]"
                  : "border-sky-200 bg-sky-50 text-sky-700"
            }`}
          >
            {isDeparted
              ? "Đã xuất bến"
              : isBoardingOpen
                ? "Đang điểm danh"
                : "Chờ mở điểm danh"}
          </span>
          <span className="font-mono text-xs font-medium text-slate-500">{vehicleMeta}</span>
        </div>

        <span className="text-xs font-semibold text-slate-600">
          Đã lên xe: <strong className="font-mono text-[#0F172A]">{boardedPct}%</strong> (
          {roster.stats.boardedCount}/{roster.trip.capacity})
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-center sm:p-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Đã lên</p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-emerald-600 sm:text-2xl">
            {boardedCount}
          </p>
        </div>
        <div className="border-l border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Chưa lên</p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-amber-600 sm:text-2xl">
            {pendingCount}
          </p>
        </div>
        <div className="border-l border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Còn trống</p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-[#EA580C] sm:text-2xl">
            {availableSeats}
          </p>
          {availableSeats > 0 && isBoardingOpen && !isDeparted && (
            <p className="text-[10px] font-bold text-orange-700">Sẵn sàng vớt</p>
          )}
        </div>
        <div className="border-l border-slate-200">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Vắng mặt</p>
          <p className="mt-0.5 font-display text-xl font-extrabold text-rose-600 sm:text-2xl">
            {roster.stats.noShowCount}
          </p>
        </div>
      </div>

      <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${boardedPct}%` }}
          title={`Đã lên xe: ${roster.stats.boardedCount}`}
        />
        <div
          className="h-full bg-amber-400 transition-all duration-300"
          style={{ width: `${pendingPct}%` }}
          title={`Chưa lên: ${pendingCount}`}
        />
      </div>
    </section>
  );
}
