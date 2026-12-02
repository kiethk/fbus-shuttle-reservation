"use client";

import { formatTimeVN } from "@/lib/format";
import type { RosterResponse } from "@/types/coordinator";

interface DepartConfirmModalProps {
  open: boolean;
  roster: RosterResponse;
  pendingCount: number;
  submitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DepartConfirmModal({
  open,
  roster,
  pendingCount,
  submitting,
  onClose,
  onConfirm,
}: DepartConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
        <h2 className="font-display text-lg font-bold text-[#191c1e]">
          Xác nhận Xe đã xuất bến (DEPARTED)
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#565E74]">
          Chốt xuất bến sẽ khóa điểm danh chuyến{" "}
          <strong>
            {formatTimeVN(roster.trip.departureTime)} · {roster.trip.origin} →{" "}
            {roster.trip.destination}
          </strong>
          :
        </p>
        <ul className="mt-2.5 list-disc space-y-1 pl-5 text-xs text-[#191c1e]">
          <li>
            <strong>{pendingCount}</strong> vé CONFIRMED chưa lên xe sẽ tự động chuyển{" "}
            <strong className="text-rose-600">NO_SHOW (+1 Strike)</strong>.
          </li>
          <li>
            <strong>{roster.waitlist.length}</strong> vé WAITLISTED còn lại chuyển{" "}
            <strong>EXPIRED</strong> (0 Strike).
          </li>
        </ul>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold text-[#565E74] hover:bg-black/5"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Đang chốt sổ..." : "Xác nhận xuất bến"}
          </button>
        </div>
      </div>
    </div>
  );
}
