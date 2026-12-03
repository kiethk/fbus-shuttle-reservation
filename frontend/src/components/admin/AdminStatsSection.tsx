"use client";

import { useMemo, useState } from "react";
import {
  Armchair,
  ArrowUpRight,
  BarChart3,
  Clock,
  CreditCard,
  MapPin,
  Wallet,
} from "lucide-react";
import { LiveFleetPanel } from "@/components/ops/LiveFleetPanel";
import { formatDateTimeVN, formatVnd } from "@/lib/format";
import type { AdminStatsResponse, AdminTab } from "@/types/admin";

interface AdminStatsSectionProps {
  stats: AdminStatsResponse;
  avgFillRate: number;
  onNavigateTab: (tab: AdminTab) => void;
}

const PAGE_SIZE = 10;

export function AdminStatsSection({
  stats,
  avgFillRate,
  onNavigateTab,
}: AdminStatsSectionProps) {
  const [subTab, setSubTab] = useState<"live" | "performance">("live");
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(stats.tripStats.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedStats = useMemo(
    () => stats.tripStats.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [stats.tripStats, safePage],
  );

  return (
    <div className="space-y-5">
      {/* 4 Executive KPI Cards — clickable jump shortcuts */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigateTab("finance")}
          className="fbus-card group cursor-pointer rounded-2xl p-5 text-left transition hover:border-slate-300"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Doanh thu đã thu</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
            {formatVnd(stats.totalRevenuePaid)}
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs font-semibold text-emerald-700">
            <span>Xem đối soát tài chính</span>
            <ArrowUpRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("finance")}
          className="fbus-card group cursor-pointer rounded-2xl p-5 text-left transition hover:border-slate-300"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Thẻ F-BUS hoạt động</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <CreditCard className="h-4 w-4" />
            </div>
          </div>
          <div className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
            {stats.activePassesCount} sinh viên
          </div>
          <div className="mt-2 text-xs font-medium text-slate-500">
            Đang còn hiệu lực đi xe buýt
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("trips")}
          className="fbus-card group cursor-pointer rounded-2xl p-5 text-left transition hover:border-slate-300"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tỷ lệ lấp đầy trung bình</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
              <Armchair className="h-4 w-4" />
            </div>
          </div>
          <div className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
            {avgFillRate}%
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs font-medium text-slate-500">
            <span>
              {stats.tripStats.length} chuyến đã ghi nhận | {stats.lockedUsersCount} SV bị khóa
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("governance")}
          className={`fbus-card group cursor-pointer rounded-2xl p-5 text-left transition ${
            stats.pendingAppealsCount > 0
              ? "border-rose-200 bg-rose-50/30 hover:border-rose-300"
              : "hover:border-slate-300"
          }`}
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Đơn mở khóa chờ duyệt</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                stats.pendingAppealsCount > 0
                  ? "bg-rose-100 text-rose-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {stats.pendingAppealsCount > 0 ? "Cần xử lý" : "Ổn định"}
            </span>
          </div>
          <div
            className={`font-display text-2xl font-extrabold tracking-tight ${
              stats.pendingAppealsCount > 0 ? "text-rose-600" : "text-[#0F172A]"
            }`}
          >
            {stats.pendingAppealsCount} đơn
          </div>
          <div className="mt-2 flex items-center gap-1 text-xs font-medium text-slate-500">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>
              {stats.pendingAppealsCount > 0
                ? "Bấm để xét duyệt ngay"
                : "Đã xử lý toàn bộ khiếu nại"}
            </span>
          </div>
        </button>
      </section>

      {/* Sub-tab Switcher: Live Fleet (Default) | Trip Performance */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs font-semibold"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "live"}
            onClick={() => setSubTab("live")}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 transition ${
              subTab === "live"
                ? "bg-white font-bold text-[#0F172A] shadow-2xs"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            <MapPin className="h-3.5 w-3.5 text-[#EA580C]" />
            <span>Bản đồ đội xe trực tuyến</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "performance"}
            onClick={() => setSubTab("performance")}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 transition ${
              subTab === "performance"
                ? "bg-white font-bold text-[#0F172A] shadow-2xs"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Hiệu suất chuyến ({stats.tripStats.length})</span>
          </button>
        </div>
      </div>

      {subTab === "live" ? (
        <LiveFleetPanel />
      ) : (
        <section className="fbus-card rounded-2xl p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-[#0F172A]">
                  Hiệu suất lấp đầy theo chuyến
                </h2>
                <p className="text-xs text-slate-500">
                  Theo dõi số khách thực tế đã lên xe và tỷ lệ vắng mặt của từng chuyến.
                </p>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-400">
                  <th className="py-2.5 pr-4">Hành trình</th>
                  <th className="py-2.5 pr-4">Giờ khởi hành</th>
                  <th className="py-2.5 pr-4">Đã lên / Sức chứa</th>
                  <th className="py-2.5 pr-4">Vắng mặt</th>
                  <th className="py-2.5">Tỷ lệ lấp đầy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedStats.map((row) => (
                  <tr key={row.tripId} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-bold text-[#0F172A]">
                      {row.origin} → {row.destination}
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-600">
                      {formatDateTimeVN(row.departureTime)}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-[#0F172A]">
                      {row.boardedCount} / {row.capacity}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-rose-600">{row.noShowCount}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full bg-[#EA580C]"
                            style={{ width: `${Math.min(100, row.fillRatePercent)}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold text-[#0F172A]">
                          {row.fillRatePercent}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
                {pagedStats.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Chưa có dữ liệu chuyến đã xuất bến.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>
                Trang <strong className="text-[#0F172A]">{safePage}</strong> / {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Trước
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
