"use client";

import type { FormEvent } from "react";
import type { AdminAppealRow } from "@/types/admin";

interface RejectAppealModalProps {
  appeal: AdminAppealRow | null;
  note: string;
  onNoteChange: (val: string) => void;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function RejectAppealModal({
  appeal,
  note,
  onNoteChange,
  submitting,
  onClose,
  onSubmit,
}: RejectAppealModalProps) {
  if (!appeal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
        <h2 className="font-display text-lg font-bold text-rose-700">
          Từ chối đơn mở khóa — {appeal.fullName}
        </h2>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <label className="block">
            <span className="text-xs font-bold text-slate-800">
              Lý do từ chối <span className="text-rose-600">*</span>
            </span>
            <textarea
              rows={3}
              required
              maxLength={500}
              placeholder="Nhập lý do gửi lại cho sinh viên..."
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs focus:border-[#F37021] focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-black/5"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {submitting ? "Đang xử lý..." : "Xác nhận từ chối"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
