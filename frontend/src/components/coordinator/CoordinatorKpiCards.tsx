"use client";

import { Bus, CheckCircle2, Clock, Users } from "lucide-react";
import type { CoordinatorKpis } from "@/types/coordinator";

export function CoordinatorKpiCards({ kpis }: { kpis: CoordinatorKpis }) {
  const fillPct =
    kpis.capacitySum > 0 ? Math.round((kpis.confirmedSum / kpis.capacitySum) * 100) : 0;

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="fbus-card rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Tổng chuyến
          </p>
          <Bus className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
        </div>
        <p className="mt-1.5 font-display text-2xl font-extrabold text-[#0F172A]">
          {kpis.totalTrips}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          {kpis.openCount} mở | {kpis.boardingCount} đang điểm danh
        </p>
      </div>

      <div className="fbus-card rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Ghế đã đặt
          </p>
          <Users className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
        </div>
        <p className="mt-1.5 font-display text-2xl font-extrabold text-[#0F172A]">
          {kpis.confirmedSum}
          <span className="text-base font-semibold text-slate-400">/{kpis.capacitySum}</span>
        </p>
        <p className="mt-0.5 text-xs text-slate-500">Lấp đầy {fillPct}% tổng sức chứa</p>
      </div>

      <div className="fbus-card rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Hàng chờ
          </p>
          <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
        </div>
        <p className="mt-1.5 font-display text-2xl font-extrabold text-amber-600">
          {kpis.waitlistSum}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">Đôn ghế tự động theo thứ tự</p>
      </div>

      <div className="fbus-card rounded-2xl p-4">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Đã xuất bến
          </p>
          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
        </div>
        <p className="mt-1.5 font-display text-2xl font-extrabold text-emerald-600">
          {kpis.departedCount}
        </p>
        <p className="mt-0.5 text-xs text-slate-500">
          {kpis.cancelledCount > 0 ? `${kpis.cancelledCount} chuyến đã hủy` : "Đã chốt đối soát"}
        </p>
      </div>
    </section>
  );
}
