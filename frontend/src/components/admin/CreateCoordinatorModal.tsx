"use client";

import type { FormEvent } from "react";
import { X } from "lucide-react";

interface CreateCoordinatorModalProps {
  open: boolean;
  email: string;
  onEmailChange: (val: string) => void;
  fullName: string;
  onFullNameChange: (val: string) => void;
  password: string;
  onPasswordChange: (val: string) => void;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (e: FormEvent) => void;
}

export function CreateCoordinatorModal({
  open,
  email,
  onEmailChange,
  fullName,
  onFullNameChange,
  password,
  onPasswordChange,
  submitting,
  onClose,
  onSubmit,
}: CreateCoordinatorModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
      <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-black/5 pb-3">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Tạo tài khoản Điều phối viên
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-black/5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <label className="block">
            <span className="text-xs font-bold text-slate-600">Email ĐPV</span>
            <input
              type="email"
              required
              placeholder="dpv1@fpt.edu.vn"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#F37021] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-600">Họ tên ĐPV</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              placeholder="Trần Minh Hoàng"
              value={fullName}
              onChange={(e) => onFullNameChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#F37021] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-600">Mật khẩu (&gt;= 6 ký tự)</span>
            <input
              type="password"
              required
              minLength={6}
              placeholder="••••••••"
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#F37021] focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-black/5"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="liquid-glass-orange rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting ? "Đang tạo..." : "Tạo tài khoản"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
