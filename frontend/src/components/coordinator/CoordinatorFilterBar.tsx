"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronDown, MapPin, Search, X } from "lucide-react";
import type {
  CoordinatorDirectionFilter,
  CoordinatorKpis,
  CoordinatorScopeFilter,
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
  allLocations: LocationItem[];
  searchQuery: string;
  onSearchChange: (val: string) => void;
  directionFilter: CoordinatorDirectionFilter;
  onDirectionChange: (val: CoordinatorDirectionFilter) => void;
  scopeFilter: CoordinatorScopeFilter;
  onScopeChange: (val: CoordinatorScopeFilter) => void;
  assignedRouteCount: number;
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
  allLocations,
  searchQuery,
  onSearchChange,
  directionFilter,
  onDirectionChange,
  scopeFilter,
  onScopeChange,
  assignedRouteCount,
  statusFilter,
  onStatusFilterChange,
  historyFilter,
  onHistoryFilterChange,
  kpis,
}: CoordinatorFilterBarProps) {
  const [originOpen, setOriginOpen] = useState(false);
  const [originQuery, setOriginQuery] = useState("");
  const originBoxRef = useRef<HTMLDivElement | null>(null);

  const selectedOrigin = useMemo(
    () => allLocations.find((l) => l.id === originFilter) ?? null,
    [allLocations, originFilter],
  );

  const filteredLocations = useMemo(() => {
    const q = originQuery.trim().toLowerCase();
    if (!q) return allLocations;
    return allLocations.filter((l) => l.name.toLowerCase().includes(q));
  }, [allLocations, originQuery]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (originBoxRef.current && !originBoxRef.current.contains(e.target as Node)) {
        setOriginOpen(false);
        setOriginQuery("");
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <section className="fbus-card rounded-2xl p-4 space-y-3">
      {/* Row 1: Date + Search + Origin + Scope */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
        <label className="min-w-0 lg:col-span-3">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Ngày khởi hành
          </span>
          <div className="relative min-w-0 overflow-hidden">
            <Calendar className="pointer-events-none absolute top-1/2 left-3 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => onDateChange(e.target.value)}
              className="block h-10 w-full min-w-0 max-w-full appearance-none rounded-xl border border-slate-300 bg-white pr-2 pl-9 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
          </div>
        </label>

        <label className="min-w-0 lg:col-span-4">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Tìm nhanh (trạm, mã tuyến, xe)
          </span>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Vd: FB-04, Xe 14, Bến Thành..."
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pr-8 pl-9 text-xs font-semibold text-[#0F172A] outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[#2563EB]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Xóa từ khóa"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </label>

        <div ref={originBoxRef} className="relative min-w-0 lg:col-span-3">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Điểm xuất phát
          </span>
          <div className="relative">
            <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#EA580C]" />
            <input
              type="text"
              value={originOpen ? originQuery : (selectedOrigin?.name ?? "")}
              placeholder="Tất cả điểm xuất phát..."
              onFocus={() => {
                setOriginOpen(true);
                setOriginQuery("");
              }}
              onChange={(e) => {
                setOriginOpen(true);
                setOriginQuery(e.target.value);
              }}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white pr-8 pl-9 text-xs font-semibold text-[#0F172A] outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[#2563EB]"
            />
            {originFilter ? (
              <button
                type="button"
                aria-label="Xóa điểm xuất phát"
                onClick={() => {
                  onOriginChange("");
                  setOriginQuery("");
                  setOriginOpen(false);
                }}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <ChevronDown
                className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
            )}
          </div>

          {originOpen && (
            <div className="absolute right-0 left-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  onOriginChange("");
                  setOriginQuery("");
                  setOriginOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition ${
                  !originFilter
                    ? "bg-orange-50 text-[#EA580C]"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>Tất cả điểm xuất phát</span>
              </button>
              {filteredLocations.length === 0 ? (
                <p className="px-3 py-3 text-center text-xs text-slate-400">
                  Không tìm thấy trạm phù hợp.
                </p>
              ) : (
                filteredLocations.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      onOriginChange(loc.id);
                      setOriginQuery("");
                      setOriginOpen(false);
                    }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                      originFilter === loc.id
                        ? "bg-blue-50 font-bold text-[#2563EB]"
                        : "text-[#0F172A] hover:bg-slate-50"
                    }`}
                  >
                    <span className="truncate">{loc.name}</span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Phạm vi tuyến
          </span>
          <div className="grid h-10 grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => onScopeChange("MINE")}
              title={
                assignedRouteCount === 0
                  ? "Chưa được Admin phân công tuyến riêng"
                  : `Lọc ${assignedRouteCount} tuyến được phân công`
              }
              className={`cursor-pointer rounded-lg px-1.5 transition ${
                scopeFilter === "MINE"
                  ? "bg-[#0F172A] text-white"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              Của tôi{assignedRouteCount > 0 ? ` (${assignedRouteCount})` : ""}
            </button>
            <button
              type="button"
              onClick={() => onScopeChange("ALL")}
              className={`cursor-pointer rounded-lg px-1.5 transition ${
                scopeFilter === "ALL"
                  ? "bg-[#0F172A] text-white"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              Tất cả
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Direction tabs + Status tabs */}
      <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Lọc theo chiều đi"
          className="grid w-full grid-cols-3 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold sm:inline-flex sm:w-auto"
        >
          {(
            [
              { id: "ALL", label: "Mọi chiều" },
              { id: "TO_CAMPUS", label: "Vào FPTU" },
              { id: "FROM_CAMPUS", label: "Từ FPTU về" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={directionFilter === tab.id}
              onClick={() => onDirectionChange(tab.id)}
              className={`h-8 cursor-pointer whitespace-nowrap rounded-lg px-3 transition ${
                directionFilter === tab.id
                  ? "bg-white font-bold text-[#0F172A] shadow-2xs"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 p-1">
          {viewMode === "history"
            ? (
                [
                  { id: "ALL", label: "Tất cả" },
                  { id: "DEPARTED", label: `Đã xuất bến (${kpis.departedCount})` },
                  { id: "CANCELLED", label: `Đã hủy (${kpis.cancelledCount})` },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => onHistoryFilterChange(pill.id)}
                  className={`h-8 shrink-0 cursor-pointer rounded-lg px-3 text-xs font-semibold transition ${
                    historyFilter === pill.id
                      ? "bg-white font-bold text-[#EA580C] shadow-2xs"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  {pill.label}
                </button>
              ))
            : (
                [
                  { id: "ALL", label: `Tất cả (${kpis.totalTrips})` },
                  { id: "OPEN", label: `Đang mở (${kpis.openCount})` },
                  { id: "BOARDING", label: `Điểm danh (${kpis.boardingCount})` },
                  { id: "DEPARTED", label: `Xuất bến (${kpis.departedCount})` },
                  { id: "CANCELLED", label: `Đã hủy (${kpis.cancelledCount})` },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => onStatusFilterChange(pill.id)}
                  className={`h-8 shrink-0 cursor-pointer rounded-lg px-3 text-xs font-semibold transition ${
                    statusFilter === pill.id
                      ? "bg-white font-bold text-[#EA580C] shadow-2xs"
                      : "text-slate-600 hover:text-[#0F172A]"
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
