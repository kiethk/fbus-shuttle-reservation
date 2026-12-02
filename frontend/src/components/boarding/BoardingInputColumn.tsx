"use client";

import type { FormEvent } from "react";
import { AlertCircle, CheckCircle2, UserPlus } from "lucide-react";
import { QrScannerBox } from "@/components/boarding/QrScannerBox";
import type { MobileTab, ScanResultBanner } from "@/types/coordinator";

interface BoardingInputColumnProps {
  isDeparted: boolean;
  submitting: boolean;
  availableSeats: number;
  confirmedCountTotal: number;
  waitlistCountTotal: number;
  scanBanner: ScanResultBanner | null;
  manualIdentifier: string;
  onManualIdentifierChange: (val: string) => void;
  walkInStudentId: string;
  onWalkInStudentIdChange: (val: string) => void;
  mobileTab: MobileTab;
  onMobileTabChange: (tab: MobileTab) => void;
  onScanIdentifier: (identifier: string) => void;
  onWalkIn: (e: FormEvent) => void;
}

export function BoardingInputColumn({
  isDeparted,
  submitting,
  availableSeats,
  confirmedCountTotal,
  waitlistCountTotal,
  scanBanner,
  manualIdentifier,
  onManualIdentifierChange,
  walkInStudentId,
  onWalkInStudentIdChange,
  mobileTab,
  onMobileTabChange,
  onScanIdentifier,
  onWalkIn,
}: BoardingInputColumnProps) {
  return (
    <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
      <QrScannerBox disabled={isDeparted} onScan={onScanIdentifier} />

      {scanBanner && (
        <div
          role="status"
          className={`liquid-glass rounded-2xl border p-3.5 ${
            scanBanner.kind === "success"
              ? "border-emerald-200 bg-emerald-50/85 text-emerald-900"
              : "border-rose-200 bg-rose-50/85 text-rose-900"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {scanBanner.kind === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            )}
            <div className="text-xs">
              <p className="font-bold">{scanBanner.title}</p>
              <p className="mt-0.5 opacity-90">{scanBanner.detail}</p>
            </div>
          </div>
        </div>
      )}

      {/* Quick Manual Entry (Shared for CONFIRMED & WAITLISTED rescue) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onScanIdentifier(manualIdentifier);
        }}
        className="liquid-glass rounded-2xl p-4"
      >
        <label className="block text-xs font-bold text-[#191c1e]">
          Nhập mã vé / MSSV dự phòng
        </label>
        <p className="mt-0.5 text-[11px] text-[#565E74]">
          Dùng chung cho cả vé Có chỗ & vớt vé Hàng chờ khi còn ghế trống.
        </p>
        <div className="mt-2.5 flex gap-2">
          <input
            type="text"
            placeholder="Vd: SE180002 hoặc FBUS-8421"
            disabled={isDeparted || submitting}
            value={manualIdentifier}
            onChange={(e) => onManualIdentifierChange(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-white/90 bg-white/80 px-3 py-2.5 text-xs font-semibold uppercase text-[#191c1e] placeholder:normal-case focus:border-[#F37021] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isDeparted || submitting || !manualIdentifier.trim()}
            className="liquid-glass-orange liquid-shine min-h-[44px] shrink-0 rounded-xl px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
          >
            Lên xe
          </button>
        </div>
      </form>

      {/* Mobile Tabs Switcher */}
      <div className="liquid-glass-subtle grid grid-cols-3 gap-1 rounded-2xl p-1 lg:hidden">
        <button
          type="button"
          onClick={() => onMobileTabChange("CONFIRMED")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            mobileTab === "CONFIRMED" ? "bg-white text-[#F37021] shadow-xs" : "text-[#565E74]"
          }`}
        >
          Có chỗ ({confirmedCountTotal})
        </button>
        <button
          type="button"
          onClick={() => onMobileTabChange("WAITLIST")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            mobileTab === "WAITLIST" ? "bg-white text-[#F37021] shadow-xs" : "text-[#565E74]"
          }`}
        >
          Hàng chờ ({waitlistCountTotal})
        </button>
        <button
          type="button"
          onClick={() => onMobileTabChange("WALKIN")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            mobileTab === "WALKIN" ? "bg-white text-[#F37021] shadow-xs" : "text-[#565E74]"
          }`}
        >
          Walk-in
        </button>
      </div>

      {/* Walk-in Card */}
      <form
        onSubmit={onWalkIn}
        className={`liquid-glass rounded-2xl p-4 ${
          mobileTab === "WALKIN" ? "block" : "hidden lg:block"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#191c1e]">
            Đón khách vãng lai (Walk-in)
          </span>
          <span className="rounded-full bg-slate-900/5 px-2 py-0.5 text-[10px] font-bold text-[#0F172A]">
            Còn {availableSeats} ghế
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-[#565E74]">
          Yêu cầu Thẻ tháng PayOS còn hạn &amp; còn ghế trống — vẫn đón SV đang bị khóa Strike đặt
          online.
        </p>
        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            placeholder="Nhập MSSV (vd: SE180200)"
            disabled={isDeparted || submitting || availableSeats <= 0}
            value={walkInStudentId}
            onChange={(e) => onWalkInStudentIdChange(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-white/90 bg-white/80 px-3 py-2.5 text-xs font-semibold uppercase text-[#191c1e] placeholder:normal-case focus:border-[#F37021] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isDeparted || submitting || availableSeats <= 0 || !walkInStudentId.trim()}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Đón Walk-in</span>
          </button>
        </div>
      </form>
    </div>
  );
}
