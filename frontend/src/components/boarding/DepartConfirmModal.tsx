"use client";

import { formatTimeVN } from "@/lib/format";
import type { RosterResponse } from "@/types/coordinator";

interface DepartConfirmModalProps {
  mode: "cutoff" | "depart" | null;
  roster: RosterResponse;
  pendingCount: number;
  submitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DepartConfirmModal({
  mode,
  roster,
  pendingCount,
  submitting,
  onClose,
  onConfirm,
}: DepartConfirmModalProps) {
  if (!mode) return null;
  const isCutoff = mode === "cutoff";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
        <h2 className="font-display text-lg font-bold text-[#191c1e]">
          {isCutoff
            ? "Chốt vắng mặt (Đến giờ khởi hành)"
            : "Xác nhận Xe đã rời bến (DEPARTED)"}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#565E74]">
          {isCutoff ? "Thao tác này sẽ xử lý các vé chưa lên xe của chuyến " : "Chốt rời bến sẽ khóa hoàn toàn điểm danh chuyến "}
          <strong>
            {formatTimeVN(roster.trip.departureTime)} · {roster.trip.origin} →{" "}
            {roster.trip.destination}
          </strong>
          :
        </p>
        <ul className="mt-2.5 list-disc space-y-1 pl-5 text-xs text-[#191c1e]">
          {pendingCount > 0 && (
            <li>
              <strong>{pendingCount}</strong> vé CONFIRMED chưa lên xe sẽ chuyển{" "}
              <strong className="text-rose-600">NO_SHOW (+1 Strike)</strong> để nhả ghế trống.
            </li>
          )}
          {roster.waitlist.length > 0 && (
            <li>
              <strong>{roster.waitlist.length}</strong> vé WAITLISTED còn lại chuyển{" "}
              <strong>EXPIRED</strong> (0 Strike).
            </li>
          )}
          {isCutoff ? (
            <li>
              <strong>Xe vẫn đang ở bến:</strong> Sau khi chốt, bạn có thể vớt thêm khách vào
              các ghế vừa nhả (khách đã bị chốt vắng mặt nếu tới trễ sẽ lên xe như khách vãng lai).
            </li>
          ) : (
            <li>Khóa hoàn toàn việc quét QR, vớt khách và chuyển chuyến sang trạng thái rời bến.</li>
          )}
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
            className={`rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50 ${
              isCutoff
                ? "liquid-glass-orange liquid-shine"
                : "bg-[#0F172A] hover:bg-slate-800"
            }`}
          >
            {submitting
              ? "Đang xử lý..."
              : isCutoff
                ? "Chốt vắng mặt & Mở vớt ghế"
                : "Xác nhận rời bến"}
          </button>
        </div>
      </div>
    </div>
  );
}
