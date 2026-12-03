"use client";

import { UserCheck } from "lucide-react";
import type { MobileTab, WaitlistPassenger } from "@/types/coordinator";

interface WaitlistPanelProps {
  mobileTab: MobileTab;
  waitlist: WaitlistPassenger[];
  availableSeats: number;
  isBoardingOpen: boolean;
  isDeparted: boolean;
  submitting: boolean;
  onScanIdentifier: (identifier: string) => void;
}

export function WaitlistPanel({
  mobileTab,
  waitlist,
  availableSeats,
  isBoardingOpen,
  isDeparted,
  submitting,
  onScanIdentifier,
}: WaitlistPanelProps) {
  return (
    <section
      className={`fbus-card rounded-2xl p-4 sm:p-5 ${
        mobileTab === "WAITLIST" ? "block" : "hidden lg:block"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="font-display text-sm font-extrabold text-[#0F172A]">
            Hàng chờ tại bến ({waitlist.length})
          </h2>
          <p className="text-[11px] text-slate-500">
            Ưu tiên theo thứ tự đăng ký. Quét QR hoặc bấm Vớt lên xe khi còn ghế trống.
          </p>
        </div>
        {availableSeats > 0 && !isDeparted && (
          <span className="font-mono text-xs font-bold text-[#EA580C]">
            Còn {availableSeats} ghế trống
          </span>
        )}
      </div>

      <div className="mt-3 space-y-2.5">
        {waitlist.length === 0 ? (
          <p className="py-5 text-center text-xs text-slate-500">
            Không còn sinh viên trong hàng chờ.
          </p>
        ) : (
          waitlist.map((w) => (
            <div
              key={w.id}
              className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 font-mono text-xs font-extrabold text-amber-800">
                  #{w.position}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F172A]">
                      {w.studentId}
                    </span>
                    <span className="text-sm font-bold text-[#0F172A]">{w.fullName}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-slate-500">
                      {w.ticketCode} | Thứ tự #{w.position}
                    </span>
                    {(w.boardingStopName || w.boardingStopOrder) && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {w.boardingStopName || `Trạm ${w.boardingStopOrder}`} →{" "}
                        {w.alightingStopName || `Trạm ${w.alightingStopOrder}`}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {!isDeparted && (
                <button
                  type="button"
                  disabled={submitting || availableSeats <= 0}
                  onClick={() => onScanIdentifier(w.ticketCode)}
                  className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
                >
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Vớt lên xe</span>
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </section>
  );
}
