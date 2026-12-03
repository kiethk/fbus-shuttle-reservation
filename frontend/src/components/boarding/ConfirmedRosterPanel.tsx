"use client";

import { QrCode, Search, Users } from "lucide-react";
import { formatTimeVN } from "@/lib/format";
import type { PassengerFilter, RosterPassenger } from "@/types/coordinator";

interface ConfirmedRosterPanelProps {
  totalShown: number;
  filteredPassengers: RosterPassenger[];
  isBoardingOpen: boolean;
  isDeparted: boolean;
  submitting: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  passengerFilter: PassengerFilter;
  onFilterChange: (val: PassengerFilter) => void;
  onReopenPayment: (studentId: string) => void;
}

export function ConfirmedRosterPanel({
  totalShown,
  filteredPassengers,
  isBoardingOpen,
  isDeparted,
  submitting,
  searchQuery,
  onSearchChange,
  passengerFilter,
  onFilterChange,
  onReopenPayment,
}: ConfirmedRosterPanelProps) {
  return (
    <section className="fbus-card rounded-2xl p-4 sm:p-5">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
          <h2 className="font-display text-sm font-extrabold text-[#0F172A]">
            {isDeparted
              ? `Bảng đối soát hành khách (${totalShown})`
              : `Đã lên xe (${totalShown})`}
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

      {/* Filter pills only needed in DEPARTED reconciliation view */}
      {isDeparted && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {(
            [
              { id: "ALL", label: "Tất cả" },
              { id: "BOARDED", label: "Đã lên xe" },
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
      )}

      <div className="mt-3 space-y-2.5">
        {filteredPassengers.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">
            {isDeparted
              ? "Không có hành khách nào khớp bộ lọc."
              : "Chưa có sinh viên nào lên xe. Quét QR hoặc nhập MSSV / mã vé bên trái để xác nhận lên xe."}
          </p>
        ) : (
          filteredPassengers.map((p) => (
            <div
              key={p.id}
              className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                p.status === "PENDING_PAYMENT"
                  ? "border-orange-200 bg-orange-50/40"
                  : "border-slate-200 bg-white"
              }`}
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
                  {p.status === "PENDING_PAYMENT" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-[#EA580C]">
                      Chờ chuyển khoản 7.000₫
                    </span>
                  )}
                  {p.status === "NO_SHOW" && (
                    <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      Vắng mặt (+1 vi phạm)
                    </span>
                  )}
                  {p.boardingStopName && (
                    <span className="text-[11px] font-medium text-slate-500">
                      Đón: <strong className="text-slate-700">{p.boardingStopName}</strong>
                    </span>
                  )}
                </div>
              </div>

              {!isDeparted && p.status === "PENDING_PAYMENT" && (
                <button
                  type="button"
                  disabled={submitting || !isBoardingOpen}
                  onClick={() => onReopenPayment(p.studentId)}
                  className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] px-3.5 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mở lại QR / Thu tiền</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
