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
  return (
    <section className="liquid-glass rounded-2xl p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#565E74]">
            Thanh đối chiếu trực tiếp
          </span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              roster.trip.status === "DEPARTED"
                ? "bg-slate-100 text-slate-700"
                : isBoardingOpen
                  ? "bg-orange-100 text-[#F37021]"
                  : "bg-sky-100 text-sky-700"
            }`}
          >
            {roster.trip.status === "DEPARTED"
              ? "DEPARTED · ĐÃ XUẤT BẾN"
              : isBoardingOpen
                ? "OPEN · ĐANG MỞ BOARDING"
                : "OPEN · CHỜ MỞ BOARDING"}
          </span>
        </div>
        <span className="text-xs font-semibold text-[#565E74]">
          Tỷ lệ lên xe: <strong className="text-[#191c1e]">{boardedPct}%</strong>
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="liquid-glass-subtle rounded-xl p-3">
          <p className="text-[11px] font-bold text-[#565E74]">Đã lên xe (BOARDED)</p>
          <p className="mt-1 font-display text-2xl font-bold text-emerald-600">
            {boardedCount}
          </p>
        </div>
        <div className="liquid-glass-subtle rounded-xl p-3">
          <p className="text-[11px] font-bold text-[#565E74]">Chưa lên (CONFIRMED)</p>
          <p className="mt-1 font-display text-2xl font-bold text-amber-600">{pendingCount}</p>
        </div>
        <div className="liquid-glass-subtle rounded-xl border border-orange-200/70 bg-orange-50/40 p-3">
          <p className="text-[11px] font-bold text-[#F37021]">Ghế trống thực tế</p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-[#F37021]">
              {availableSeats}
            </span>
            {roster.stats.availableSeats > 0 && isBoardingOpen && !isDeparted && (
              <span className="text-[10px] font-bold text-orange-700">Sẵn sàng vớt</span>
            )}
          </div>
        </div>
        <div className="liquid-glass-subtle rounded-xl p-3">
          <p className="text-[11px] font-bold text-[#565E74]">Sức chứa xe</p>
          <p className="mt-1 font-display text-2xl font-bold text-[#0F172A]">
            {roster.trip.capacity}
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200/70">
        <div
          className="h-full bg-emerald-500 transition-all duration-500"
          style={{ width: `${boardedPct}%` }}
          title={`Đã lên xe: ${roster.stats.boardedCount}`}
        />
        <div
          className="h-full bg-amber-400 transition-all duration-500"
          style={{ width: `${pendingPct}%` }}
          title={`Chưa lên: ${pendingCount}`}
        />
      </div>
    </section>
  );
}
