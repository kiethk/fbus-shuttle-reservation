"use client";

import { Calendar, MapPin } from "lucide-react";
import type {
  CoordinatorKpis,
  CoordinatorView,
  HistoryStatusFilter,
  LocationItem,
  StatusFilter,
} from "@/types/coordinator";

interface CoordinatorFilterBarProps {
  viewMode: CoordinatorView;
  dateFilter: string;
  onDateChange: (val: string) => void;
  originFilter: string;
  onOriginChange: (val: string) => void;
  pickupLocations: LocationItem[];
  statusFilter: StatusFilter;
  onStatusFilterChange: (val: StatusFilter) => void;
  historyFilter: HistoryStatusFilter;
  onHistoryFilterChange: (val: HistoryStatusFilter) => void;
  kpis: CoordinatorKpis;
}

export function CoordinatorFilterBar({
  viewMode,
  dateFilter,
  onDateChange,
  originFilter,
  onOriginChange,
  pickupLocations,
  statusFilter,
  onStatusFilterChange,
  historyFilter,
  onHistoryFilterChange,
  kpis,
}: CoordinatorFilterBarProps) {
  return (
    <section className="liquid-glass rounded-2xl p-4">
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
              Ngày khởi hành
            </span>
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-[#565E74]" />
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => onDateChange(e.target.value)}
                className="w-full min-w-0 max-w-full rounded-xl border border-white/90 bg-white/75 py-2 pl-9 pr-3 text-xs font-semibold text-[#191c1e] shadow-2xs focus:border-[#F37021] focus:outline-none"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
              Điểm đón chuẩn
            </span>
            <div className="relative flex items-center">
              <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-[#F37021]" />
              <select
                value={originFilter}
                onChange={(e) => onOriginChange(e.target.value)}
                className="w-full min-w-0 max-w-full rounded-xl border border-white/90 bg-white/75 py-2 pl-9 pr-3 text-xs font-semibold text-[#191c1e] shadow-2xs focus:border-[#F37021] focus:outline-none"
              >
                <option value="">Tất cả điểm đón chuẩn</option>
                {pickupLocations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </label>
        </div>

        <div className="liquid-glass-subtle flex items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl p-1 sm:flex-wrap">
          {viewMode === "history"
            ? (
                [
                  { id: "ALL", label: "Tất cả" },
                  { id: "DEPARTED", label: "Đã xuất bến" },
                  { id: "CANCELLED", label: "Đã hủy" },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => onHistoryFilterChange(pill.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    historyFilter === pill.id
                      ? "bg-white font-bold text-[#F37021] shadow-xs"
                      : "text-[#565E74] hover:text-[#191c1e]"
                  }`}
                >
                  {pill.label}
                </button>
              ))
            : (
                [
                  { id: "ALL", label: `Tất cả (${kpis.totalTrips})` },
                  { id: "OPEN", label: `OPEN (${kpis.openCount})` },
                  { id: "BOARDING", label: `Đang Boarding (${kpis.boardingCount})` },
                  { id: "DEPARTED", label: `DEPARTED (${kpis.departedCount})` },
                  { id: "CANCELLED", label: `CANCELLED (${kpis.cancelledCount})` },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => onStatusFilterChange(pill.id)}
                  className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === pill.id
                      ? "bg-white font-bold text-[#F37021] shadow-xs"
                      : "text-[#565E74] hover:text-[#191c1e]"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
        </div>
      </div>
    </section>
  );
}
