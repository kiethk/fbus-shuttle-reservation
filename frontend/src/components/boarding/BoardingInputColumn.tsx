"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { QrScannerBox } from "@/components/boarding/QrScannerBox";
import type { MobileTab, ScanResultBanner } from "@/types/coordinator";

interface BoardingInputColumnProps {
  canScan: boolean;
  submitting: boolean;
  availableSeats: number;
  confirmedCountTotal: number;
  waitlistCountTotal: number;
  scanBanner: ScanResultBanner | null;
  manualIdentifier: string;
  onManualIdentifierChange: (val: string) => void;
  mobileTab: MobileTab;
  onMobileTabChange: (tab: MobileTab) => void;
  onScanIdentifier: (identifier: string) => void;
}

export function BoardingInputColumn({
  canScan,
  submitting,
  availableSeats,
  confirmedCountTotal,
  waitlistCountTotal,
  scanBanner,
  manualIdentifier,
  onManualIdentifierChange,
  mobileTab,
  onMobileTabChange,
  onScanIdentifier,
}: BoardingInputColumnProps) {
  return (
    <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
      <QrScannerBox disabled={!canScan} onScan={onScanIdentifier} />

      {scanBanner && (
        <div
          role="status"
          className={`rounded-2xl border p-3.5 ${
            scanBanner.kind === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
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

      {/* Unified 4-tier Check-in Input: Booked -> Waitlist -> F-BUS Pass -> Wallet 7k -> Cash/QR */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onScanIdentifier(manualIdentifier);
        }}
        className="fbus-card rounded-2xl p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-[#0F172A]">
            Nhập mã vé hoặc MSSV
          </label>
          <span className="font-mono text-[11px] font-bold text-[#EA580C]">
            Còn {availableSeats} ghế
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Tự nhận diện: Vé đã đặt → Hàng chờ → Thẻ F-BUS → Trừ Ví 7.000đ → Thu QR / tiền mặt tại xe.
        </p>
        <div className="mt-2.5 flex gap-2">
          <input
            type="text"
            autoCapitalize="characters"
            placeholder="Vd: SE180105 hoặc FBUS-D405"
            disabled={!canScan || submitting}
            value={manualIdentifier}
            onChange={(e) => onManualIdentifierChange(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-semibold uppercase text-[#0F172A] outline-none placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-[#2563EB] disabled:bg-slate-100 disabled:text-slate-400"
          />
          <button
            type="submit"
            disabled={!canScan || submitting || !manualIdentifier.trim()}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Lên xe
          </button>
        </div>
      </form>

      {/* Mobile Tabs Switcher (2 clean tabs) */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-slate-200 bg-white p-1 lg:hidden">
        <button
          type="button"
          onClick={() => onMobileTabChange("CONFIRMED")}
          className={`h-9 cursor-pointer rounded-xl text-xs font-bold transition ${
            mobileTab === "CONFIRMED"
              ? "bg-[#0F172A] text-white"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Có chỗ ({confirmedCountTotal})
        </button>
        <button
          type="button"
          onClick={() => onMobileTabChange("WAITLIST")}
          className={`h-9 cursor-pointer rounded-xl text-xs font-bold transition ${
            mobileTab === "WAITLIST"
              ? "bg-[#0F172A] text-white"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Hàng chờ ({waitlistCountTotal})
        </button>
      </div>
    </div>
  );
}
