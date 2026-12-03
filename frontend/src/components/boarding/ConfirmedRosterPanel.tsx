"use client";

import { Search, UserCheck, Users } from "lucide-react";
import { formatTimeVN } from "@/lib/format";
import type { MobileTab, PassengerFilter, RosterPassenger, WaitlistPassenger } from "@/types/coordinator";

interface ConfirmedRosterPanelProps {
  mobileTab: MobileTab;
  totalConfirmed: number;
  filteredConfirmed: RosterPassenger[];
  waitlist: WaitlistPassenger[];
  availableSeats: number;
  isBoardingOpen: boolean;
  isDeparted: boolean;
  submitting: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  passengerFilter: PassengerFilter;
  onFilterChange: (val: PassengerFilter) => void;
  onScanIdentifier: (identifier: string) => void;
}

export function ConfirmedRosterPanel({
  mobileTab,
  totalConfirmed,
  filteredConfirmed,
  waitlist,
  availableSeats,
  isBoardingOpen,
  isDeparted,
  submitting,
  searchQuery,
  onSearchChange,
  passengerFilter,
  onFilterChange,
  onScanIdentifier,
}: ConfirmedRosterPanelProps) {
  return (
    <section
      className={`fbus-card rounded-2xl p-4 sm:p-5 ${
        mobileTab === "CONFIRMED" ? "block" : "hidden lg:block"
      }`}
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
          <h2 className="font-display text-sm font-extrabold text-[#0F172A]">
            {isDeparted
              ? `Bảng đối soát hành khách (${totalConfirmed})`
              : `Hành khách Có chỗ (${totalConfirmed})`}
          </h2>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm MSSV, tên, mã vé..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-9 w-full rounded-xl border border-slate-300 bg-white pr-3 pl-8 text-xs font-medium text-[#0F172A] outline-none placeholder:text-slate-400 focus:border-[#2563EB] sm:w-56"
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            { id: "ALL", label: "Tất cả" },
            { id: "BOARDED", label: "Đã lên xe" },
            { id: "CONFIRMED", label: "Chờ lên xe" },
            { id: "NO_SHOW", label: "Vắng mặt" },
          ] as const
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => onFilterChange(chip.id)}
            className={`h-8 cursor-pointer rounded-lg px-3 text-xs font-bold transition ${
              passengerFilter === chip.id
                ? "bg-[#0F172A] text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-2.5">
        {filteredConfirmed.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            Không có hành khách nào khớp bộ lọc.
          </p>
        ) : (
          filteredConfirmed.map((p) => (
            <div
              key={p.id}
              className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#0F172A]">
                    {p.studentId}
                  </span>
                  <span className="text-sm font-bold text-[#0F172A]">{p.fullName}</span>
                  <span className="font-mono text-[11px] font-medium text-slate-500">
                    | {p.ticketCode}
                  </span>
                  {p.entryType === "WALK_IN" && (
                    <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                      Lên trực tiếp
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {p.status === "BOARDED" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      ✓ Đã lên xe {p.boardedAt ? `| ${formatTimeVN(p.boardedAt)}` : ""}
                    </span>
                  )}
                  {p.status === "CONFIRMED" && (
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                      Chờ lên xe
                    </span>
                  )}
                  {p.status === "NO_SHOW" && (
                    <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      Vắng mặt (+1 vi phạm)
                    </span>
                  )}
                  {(p.boardingStopName || p.boardingStopOrder) && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {p.boardingStopName || `Trạm ${p.boardingStopOrder}`} →{" "}
                      {p.alightingStopName || `Trạm ${p.alightingStopOrder}`}
                    </span>
                  )}
                </div>
              </div>

              {!isDeparted && p.status === "CONFIRMED" && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting || !isBoardingOpen}
                    onClick={() => onScanIdentifier(p.ticketCode)}
                    className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Lên xe</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Mobile Waitlist #1 Teaser */}
      {!isDeparted && waitlist.length > 0 && availableSeats > 0 && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-orange-200/70 bg-orange-50/70 p-3 lg:hidden">
          <div className="min-w-0 text-xs">
            <p className="font-bold text-[#EA580C]">
              Hàng chờ #1: {waitlist[0].fullName} ({waitlist[0].studentId})
            </p>
            <p className="text-[11px] text-slate-600">
              Còn {availableSeats} ghế trống · Sẵn sàng vớt FIFO
            </p>
          </div>
          <button
            type="button"
            disabled={submitting || !isBoardingOpen}
            onClick={() => onScanIdentifier(waitlist[0].ticketCode)}
            className="min-h-[44px] shrink-0 rounded-xl bg-[#EA580C] px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Vớt ngay
          </button>
        </div>
      )}
    </section>
  );
}
