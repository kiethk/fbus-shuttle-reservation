"use client";

import {
  Armchair,
  ArrowUpRight,
  BarChart3,
  Clock,
  CreditCard,
  Wallet,
} from "lucide-react";
import { formatDateTimeVN, formatVnd } from "@/lib/format";
import type { AdminStatsResponse } from "@/types/admin";

interface AdminStatsSectionProps {
  stats: AdminStatsResponse;
  avgFillRate: number;
}

export function AdminStatsSection({ stats, avgFillRate }: AdminStatsSectionProps) {
  return (
    <div className="space-y-6">
      {/* 4 Executive KPI Cards (Stats Tab Only) */}
      <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        {/* KPI 1: Doanh thu PayOS */}
        <div className="liquid-glass group rounded-2xl border border-white/85 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Doanh thu PayOS</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-200/60 bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-105">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            {formatVnd(stats.totalRevenuePaid)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-600">
              <ArrowUpRight className="mr-0.5 h-3 w-3" />
              PAID
            </span>
            <span>• Đối soát Webhook PayOS</span>
          </div>
        </div>

        {/* KPI 2: Thẻ tháng đang hoạt động */}
        <div className="liquid-glass group rounded-2xl border border-white/85 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Thẻ tháng đang hoạt động</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-200/60 bg-sky-50 text-sky-600 transition-transform group-hover:scale-105">
              <CreditCard className="h-4 w-4" />
            </div>
          </div>
          <div className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            {stats.activePassesCount} SV
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <span className="inline-flex items-center rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-semibold text-sky-600">
              Active
            </span>
            <span>• Đang còn hiệu lực</span>
          </div>
        </div>

        {/* KPI 3: Tỷ lệ lấp đầy trung bình */}
        <div className="liquid-glass group rounded-2xl border border-white/85 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tỷ lệ lấp đầy trung bình</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-orange-200/60 bg-orange-50 text-[#F37021] transition-transform group-hover:scale-105">
              <Armchair className="h-4 w-4" />
            </div>
          </div>
          <div className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
            {avgFillRate}%
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>
              {stats.tripStats.length} chuyến · {stats.lockedUsersCount} SV khóa
            </span>
          </div>
        </div>

        {/* KPI 4: Đơn mở khóa chờ duyệt */}
        <div className="liquid-glass group rounded-2xl border border-rose-200/70 bg-gradient-to-br from-white/80 to-rose-50/45 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Đơn mở khóa chờ duyệt</span>
            {stats.pendingAppealsCount > 0 ? (
              <span className="animate-pulse rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                Cần xử lý
              </span>
            ) : (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                Ổn định
              </span>
            )}
          </div>
          <div className="font-display text-2xl font-extrabold tracking-tight text-rose-600">
            {stats.pendingAppealsCount} đơn
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Clock className="h-3.5 w-3.5 text-rose-500" />
            <span>
              {stats.pendingAppealsCount > 0
                ? "Khiếu nại khóa Strike chờ duyệt"
                : "Đã xử lý toàn bộ đơn"}
            </span>
          </div>
        </div>
      </section>

      {/* Trip Fill Rate Table */}
      <section className="liquid-glass rounded-2xl border border-white/85 p-6">
        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-200/70 pb-4">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
            <BarChart3 className="h-4 w-4" />
          </div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Thống kê tỷ lệ lấp đầy theo chuyến (GROUP BY)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200/80 text-[11px] uppercase text-slate-500">
                <th className="py-2.5 pr-4">Tuyến xe</th>
                <th className="py-2.5 pr-4">Giờ chạy</th>
                <th className="py-2.5 pr-4">Đã lên / Sức chứa</th>
                <th className="py-2.5 pr-4">No-show</th>
                <th className="py-2.5">Tỷ lệ lấp đầy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60">
              {stats.tripStats.map((row) => (
                <tr key={row.tripId} className="hover:bg-white/60">
                  <td className="py-3 pr-4 font-bold text-slate-900">
                    {row.origin} → {row.destination}
                  </td>
                  <td className="py-3 pr-4 text-slate-500">
                    {formatDateTimeVN(row.departureTime)}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-slate-800">
                    {row.boardedCount} / {row.capacity}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-rose-600">{row.noShowCount}</td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full bg-[#F37021]"
                          style={{ width: `${Math.min(100, row.fillRatePercent)}%` }}
                        />
                      </div>
                      <span className="font-bold text-slate-900">{row.fillRatePercent}%</span>
                    </div>
                  </td>
                </tr>
              ))}
              {stats.tripStats.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">
                    Chưa có dữ liệu thống kê chuyến.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
