"use client";

import { Search, Undo2, UserCheck, Users, UserX } from "lucide-react";
import { formatTimeVN } from "@/lib/format";
import type {
  MobileTab,
  PassengerFilter,
  RosterPassenger,
  WaitlistPassenger,
} from "@/types/coordinator";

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
  onNoShow: (passenger: RosterPassenger) => void;
  onUndoNoShow: (passenger: RosterPassenger) => void;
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
  onNoShow,
  onUndoNoShow,
}: ConfirmedRosterPanelProps) {
  return (
    <section
      className={`fbus-card rounded-2xl p-4 sm:p-5 ${
        mobileTab === "CONFIRMED" ? "block" : "hidden lg:block"
      }`}
    >
      <div className="flex flex-col gap-3 border-b border-black/5 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#F37021]" />
          <h2 className="font-display text-sm font-bold text-[#191c1e]">
            Đã có chỗ ({totalConfirmed})
          </h2>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#565E74]" />
          <input
            type="text"
            placeholder="Tìm MSSV, tên, mã vé..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full rounded-xl border border-white/90 bg-white/75 py-1.5 pl-8 pr-3 text-xs focus:border-[#F37021] focus:outline-none sm:w-56"
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {(
          [
            { id: "ALL", label: "Tất cả" },
            { id: "CONFIRMED", label: "Chưa lên" },
            { id: "BOARDED", label: "Đã lên" },
            { id: "NO_SHOW", label: "No-show" },
          ] as const
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => onFilterChange(chip.id)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
              passengerFilter === chip.id
                ? "bg-[#F37021] text-white"
                : "bg-white/60 text-[#565E74] hover:bg-white"
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-2.5">
        {filteredConfirmed.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#565E74]">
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
                  <span className="font-mono text-xs font-bold text-[#0F172A]">{p.studentId}</span>
                  <span className="text-sm font-bold text-[#191c1e]">{p.fullName}</span>
                  <span className="rounded bg-slate-900/5 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#565E74]">
                    {p.ticketCode}
                  </span>
                  {p.entryType === "WALK_IN" && (
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                      WALK-IN
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {p.status === "BOARDED" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      ✓ Đã lên xe {p.boardedAt ? `| ${formatTimeVN(p.boardedAt)}` : ""}
                    </span>
                  )}
                  {p.status === "CONFIRMED" && (
                    <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                      Chưa lên xe
                    </span>
                  )}
                  {p.boardingStopName && (
                    <span className="text-[11px] font-medium text-slate-500">
                      Đón: <strong className="text-slate-700">{p.boardingStopName}</strong>
                    </span>
                  )}
                  {p.status === "PENDING_PAYMENT" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-[#EA580C]">
                      Chờ chuyển khoản 7.000₫
                    </span>
                  )}
                  {p.status === "NO_SHOW" && (
                    <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      Vắng mặt (+1 vi phạm)
                    </span>
                  )}
                </div>
              </div>

              {!isDeparted && (
                <div className="flex flex-wrap items-center gap-2">
                  {p.status === "CONFIRMED" && (
                    <>
                      <button
                        type="button"
                        disabled={submitting || !isBoardingOpen}
                        onClick={() => onScanIdentifier(p.ticketCode)}
                        className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Lên xe</span>
                      </button>
                      <button
                        type="button"
                        disabled={submitting || !isBoardingOpen}
                        title={
                          isBoardingOpen
                            ? "Đánh dấu vắng mặt (+1 vi phạm)"
                            : "Chỉ thao tác trong khung giờ điểm danh"
                        }
                        onClick={() => onNoShow(p)}
                        className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        <span>Vắng mặt</span>
                      </button>
                    </>
                  )}

                  {p.status === "PENDING_PAYMENT" && (
                    <button
                      type="button"
                      disabled={submitting || !isBoardingOpen}
                      onClick={() => onScanIdentifier(p.studentId)}
                      className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#EA580C] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Mở lại QR / Thu tiền</span>
                    </button>
                  )}

                  {p.status === "NO_SHOW" && (
                    <button
                      type="button"
                      disabled={submitting || !isBoardingOpen || availableSeats <= 0}
                      onClick={() => onUndoNoShow(p)}
                      className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3.5 text-xs font-bold text-sky-700 transition hover:bg-sky-100 disabled:cursor-not-allowed disabled:opacity-45 sm:flex-none"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      <span>Hoàn tác vắng mặt</span>
                    </button>
                  )}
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
            <p className="font-bold text-[#F37021]">
              Hàng chờ #1: {waitlist[0].fullName} ({waitlist[0].studentId})
            </p>
            <p className="text-[11px] text-[#565E74]">
              Còn {availableSeats} ghế trống · Sẵn sàng vớt FIFO
            </p>
          </div>
          <button
            type="button"
            disabled={submitting || !isBoardingOpen}
            onClick={() => onScanIdentifier(waitlist[0].ticketCode)}
            className="liquid-glass-orange min-h-[44px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            Vớt ngay
          </button>
        </div>
      )}
    </section>
  );
}
