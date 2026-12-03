"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { QrScannerBox } from "@/components/boarding/QrScannerBox";
import type { MobileTab, RosterStopItem, ScanResultBanner } from "@/types/coordinator";

interface BoardingInputColumnProps {
  canScan: boolean;
  submitting: boolean;
  availableSeats: number;
  confirmedCountTotal: number;
  waitlistCountTotal: number;
  scanBanner: ScanResultBanner | null;
  manualIdentifier: string;
  onManualIdentifierChange: (val: string) => void;
  stops?: RosterStopItem[];
  walkInBoardingStop: number;
  walkInAlightingStop: number;
  onWalkInBoardingStopChange: (stopOrder: number) => void;
  onWalkInAlightingStopChange: (stopOrder: number) => void;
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
  stops = [],
  walkInBoardingStop,
  walkInAlightingStop,
  onWalkInBoardingStopChange,
  onWalkInAlightingStopChange,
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

      {/* Unified Entry (CONFIRMED, WAITLISTED & Walk-in) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onScanIdentifier(manualIdentifier);
        }}
        className="fbus-card rounded-2xl p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <label className="text-xs font-bold text-[#0F172A]">
            Nhập mã vé / MSSV
          </label>
          <span className="font-mono text-[11px] font-bold text-[#EA580C]">
            Còn {availableSeats} ghế
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Dùng chung cho khách Có chỗ, Hàng chờ và khách vãng lai (kể cả SV chưa có tài khoản).
        </p>
        {stops.length > 2 && (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <label className="block text-[10px] font-semibold text-[#565E74]">
              Trạm lên (Trạm hiện tại)
              <select
                disabled
                value={walkInBoardingStop}
                onChange={(e) => onWalkInBoardingStopChange(Number(e.target.value))}
                className="mt-1 w-full cursor-not-allowed rounded-lg border border-white/90 bg-slate-100/80 px-2 py-1.5 text-[11px] font-semibold text-[#565E74]"
              >
                {stops.slice(0, -1).map((s) => (
                  <option key={s.stopOrder} value={s.stopOrder}>
                    {s.stopOrder}. {s.locationName}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[10px] font-semibold text-[#565E74]">
              Trạm xuống (Walk-in)
              <select
                disabled={!canScan || submitting}
                value={walkInAlightingStop}
                onChange={(e) => onWalkInAlightingStopChange(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/90 bg-white/80 px-2 py-1.5 text-[11px] font-semibold text-[#191c1e] focus:border-[#F37021] focus:outline-none"
              >
                {stops
                  .filter((s) => s.stopOrder > walkInBoardingStop)
                  .map((s) => (
                    <option key={s.stopOrder} value={s.stopOrder}>
                      {s.stopOrder}. {s.locationName}
                    </option>
                  ))}
              </select>
            </label>
          </div>
        )}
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

      {/* Mobile Tabs Switcher */}
      <div className="fbus-card grid grid-cols-2 gap-1 rounded-2xl p-1 lg:hidden">
        <button
          type="button"
          onClick={() => onMobileTabChange("CONFIRMED")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            mobileTab === "CONFIRMED" ? "bg-slate-900 text-white shadow-xs" : "text-slate-600"
          }`}
        >
          Có chỗ ({confirmedCountTotal})
        </button>
        <button
          type="button"
          onClick={() => onMobileTabChange("WAITLIST")}
          className={`rounded-xl py-2 text-xs font-bold transition ${
            mobileTab === "WAITLIST" ? "bg-slate-900 text-white shadow-xs" : "text-slate-600"
          }`}
        >
          Hàng chờ ({waitlistCountTotal})
        </button>
      </div>
    </div>
  );
}
