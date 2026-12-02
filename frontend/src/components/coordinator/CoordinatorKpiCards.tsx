"use client";

import { Bus, CheckCircle2, Clock, Users } from "lucide-react";
import type { CoordinatorKpis } from "@/types/coordinator";

export function CoordinatorKpiCards({ kpis }: { kpis: CoordinatorKpis }) {
  return (
    <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
      <div className="liquid-glass rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
            Tổng chuyến hôm nay
          </p>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-50 text-[#F37021]">
            <Bus className="h-3.5 w-3.5" />
          </div>
        </div>
        <p className="mt-1.5 font-display text-2xl font-bold text-[#191c1e]">
          {kpis.totalTrips}
        </p>
        <p className="mt-0.5 text-[11px] text-[#565E74]">{kpis.openCount} chuyến đang mở</p>
      </div>

      <div className="liquid-glass rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
            Ghế đã xác nhận
          </p>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
            <Users className="h-3.5 w-3.5" />
          </div>
        </div>
        <p className="mt-1.5 font-display text-2xl font-bold text-[#F37021]">
          {kpis.confirmedSum}/{kpis.capacitySum}
        </p>
        <p className="mt-0.5 text-[11px] text-[#565E74]">
          {kpis.capacitySum > 0
            ? `${Math.round((kpis.confirmedSum / kpis.capacitySum) * 100)}% tổng sức chứa`
            : "Chưa có chuyến"}
        </p>
      </div>

      <div className="liquid-glass rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
            Đang chờ (Waitlist)
          </p>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
            <Clock className="h-3.5 w-3.5" />
          </div>
        </div>
        <p className="mt-1.5 font-display text-2xl font-bold text-amber-600">
          {kpis.waitlistSum}
        </p>
        <p className="mt-0.5 text-[11px] text-[#565E74]">Xếp hàng FIFO tự động</p>
      </div>

      <div className="liquid-glass rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
            Đã xuất bến
          </p>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" />
          </div>
        </div>
        <p className="mt-1.5 font-display text-2xl font-bold text-emerald-600">
          {kpis.departedCount}
        </p>
        <p className="mt-0.5 text-[11px] text-[#565E74]">Đã chốt sổ đối soát</p>
      </div>
    </section>
  );
}
