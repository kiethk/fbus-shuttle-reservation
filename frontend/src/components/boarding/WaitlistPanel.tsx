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
      className={`liquid-glass rounded-2xl p-4 sm:p-5 ${
        mobileTab === "WAITLIST" ? "block" : "hidden lg:block"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 pb-3">
        <div>
          <h2 className="font-display text-sm font-bold text-[#191c1e]">
            Hàng chờ tại bến ({waitlist.length})
          </h2>
          <p className="text-[11px] text-[#565E74]">
            {availableSeats > 0 && isBoardingOpen
              ? "Ưu tiên theo thứ tự đăng ký (FIFO). Quét QR hoặc bấm Vớt để lên xe ngay bằng Thẻ tháng còn hạn."
              : "Ưu tiên theo thứ tự đăng ký (FIFO). Vớt vé chờ khi đã mở Boarding và còn ghế trống thực tế."}
          </p>
        </div>
        {availableSeats > 0 && !isDeparted && (
          <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-[#F37021]">
            {availableSeats} ghế trống
          </span>
        )}
      </div>

      <div className="mt-3 space-y-2.5">
        {waitlist.length === 0 ? (
          <p className="py-5 text-center text-xs text-[#565E74]">
            Không còn sinh viên trong hàng chờ.
          </p>
        ) : (
          waitlist.map((w) => (
            <div
              key={w.id}
              className="liquid-glass-subtle flex flex-col gap-2.5 rounded-xl p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800">
                  #{w.position}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F172A]">
                      {w.studentId}
                    </span>
                    <span className="text-sm font-bold text-[#191c1e]">{w.fullName}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-[#565E74]">
                      {w.ticketCode} · WAITLISTED #{w.position}
                    </span>
                    {(w.boardingStopName || w.boardingStopOrder) && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-[#565E74]">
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
                  className="liquid-glass-orange inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-45 sm:w-auto"
                >
                  <UserCheck className="h-3.5 w-3.5" />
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
