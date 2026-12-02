"use client";

import { Calendar, GraduationCap, Loader2, MapPin, Search } from "lucide-react";
import { todayIsoVN } from "@/lib/format";
import type { LocationItem } from "@/types/student";

export type TimePeriod = "ALL" | "MORNING" | "AFTERNOON";

export function TripFilterBar({
  date,
  originId,
  period,
  locations,
  loading,
  tripCount,
  onDateChange,
  onOriginChange,
  onPeriodChange,
  onSubmit,
}: {
  date: string;
  originId: string;
  period: TimePeriod;
  locations: LocationItem[];
  loading: boolean;
  tripCount: number;
  onDateChange: (val: string) => void;
  onOriginChange: (val: string) => void;
  onPeriodChange: (val: TimePeriod) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <div className="space-y-4">
      <form
        onSubmit={onSubmit}
        className="fbus-card flex flex-col gap-3 rounded-2xl p-4 sm:grid sm:grid-cols-2 lg:flex lg:flex-row lg:items-end"
      >
        <div className="lg:w-[196px] lg:shrink-0">
          <label
            htmlFor="trip-date"
            className="mb-1.5 block px-0.5 font-[family-name:var(--font-ui)] text-[11px] font-bold tracking-wider text-slate-500 uppercase"
          >
            Ngày khởi hành
          </label>
          <div className="relative">
            <Calendar
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="trip-date"
              type="date"
              required
              min={todayIsoVN()}
              value={date}
              onChange={(e) => onDateChange(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 font-mono text-sm font-semibold text-[#0F172A] outline-none transition focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/15"
            />
          </div>
        </div>

        <div className="lg:min-w-0 lg:flex-1">
          <label
            htmlFor="trip-origin"
            className="mb-1.5 block px-0.5 font-[family-name:var(--font-ui)] text-[11px] font-bold tracking-wider text-slate-500 uppercase"
          >
            Điểm đón
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#F37021]"
              aria-hidden="true"
            />
            <select
              id="trip-origin"
              value={originId}
              onChange={(e) => onOriginChange(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-10 text-sm font-semibold text-[#0F172A] outline-none transition focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/15"
            >
              <option value="">Tất cả điểm đón KTX &amp; Thủ Đức</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lg:w-[205px] lg:shrink-0">
          <span className="mb-1.5 block px-0.5 font-[family-name:var(--font-ui)] text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            Điểm đến
          </span>
          <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm font-semibold text-slate-700">
            <GraduationCap
              className="h-4 w-4 shrink-0 text-[#F37021]"
              aria-hidden="true"
            />
            <span className="truncate">FPTU Campus</span>
          </div>
        </div>

        <div className="lg:shrink-0">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 font-[family-name:var(--font-ui)] text-sm font-bold text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] disabled:opacity-60 lg:w-auto"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#F37021]" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-[#F37021]" aria-hidden="true" />
            )}
            <span>{loading ? "Đang tìm..." : "Tìm chuyến"}</span>
          </button>
        </div>
      </form>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            Lịch chạy xe buýt F-BUS
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {tripCount} chuyến đang mở đăng ký · Giữ ghế tức thì &amp; hàng chờ FIFO
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Lọc theo khung giờ"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 font-[family-name:var(--font-ui)] text-xs font-semibold"
        >
          {(
            [
              { id: "ALL", label: "Tất cả" },
              { id: "MORNING", label: "Sáng (< 12:00)" },
              { id: "AFTERNOON", label: "Chiều (≥ 12:00)" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              role="tab"
              aria-selected={period === opt.id}
              onClick={() => onPeriodChange(opt.id)}
              className={`min-h-9 rounded-lg px-3.5 py-1.5 transition ${
                period === opt.id
                  ? "bg-[#0F172A] text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
