"use client";

import type { FormEvent } from "react";
import { AlertCircle, CheckCircle2, UserPlus } from "lucide-react";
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
  walkInStudentId: string;
  onWalkInStudentIdChange: (val: string) => void;
  mobileTab: MobileTab;
  onMobileTabChange: (tab: MobileTab) => void;
  onScanIdentifier: (identifier: string) => void;
  onWalkIn: (e: FormEvent) => void;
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
  walkInStudentId,
  onWalkInStudentIdChange,
  mobileTab,
  onMobileTabChange,
  onScanIdentifier,
  onWalkIn,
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

      {/* Quick Manual Entry (Shared for CONFIRMED & WAITLISTED rescue) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onScanIdentifier(manualIdentifier);
        }}
        className="fbus-card rounded-2xl p-4"
      >
        <label className="block text-xs font-bold text-[#0F172A]">
          Nhập mã vé hoặc MSSV
        </label>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Dùng chung cho khách đã đặt chỗ và vớt khách hàng chờ khi còn ghế trống.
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

      {/* Mobile Tabs Switcher */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-white p-1 lg:hidden">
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
        <button
          type="button"
          onClick={() => onMobileTabChange("WALKIN")}
          className={`h-9 cursor-pointer rounded-xl text-xs font-bold transition ${
            mobileTab === "WALKIN"
              ? "bg-[#0F172A] text-white"
              : "text-slate-600 hover:bg-slate-50"
          }`}
        >
          Lên trực tiếp
        </button>
      </div>

      {/* Direct Walk-in Card */}
      <form
        onSubmit={onWalkIn}
        className={`fbus-card rounded-2xl p-4 ${
          mobileTab === "WALKIN" ? "block" : "hidden lg:block"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-[#0F172A]">
            Đón sinh viên lên xe trực tiếp
          </span>
          <span className="font-mono text-xs font-bold text-[#EA580C]">
            Còn {availableSeats} ghế
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Ghi nhận sinh viên lên trực tiếp tại trạm hiện tại khi xe còn ghế trống.
        </p>
        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            autoCapitalize="characters"
            placeholder="Nhập MSSV (vd: SE180200)"
            disabled={!canScan || submitting || availableSeats <= 0}
            value={walkInStudentId}
            onChange={(e) => onWalkInStudentIdChange(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 font-mono text-xs font-semibold uppercase text-[#0F172A] outline-none placeholder:font-sans placeholder:font-normal placeholder:normal-case placeholder:text-slate-400 focus:border-[#2563EB] disabled:bg-slate-100 disabled:text-slate-400"
          />
          <button
            type="submit"
            disabled={!canScan || submitting || availableSeats <= 0 || !walkInStudentId.trim()}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 text-xs font-extrabold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xác nhận lên xe</span>
          </button>
        </div>
      </form>
    </div>
  );
}
