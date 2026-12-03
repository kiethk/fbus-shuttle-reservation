"use client";

import { UserCheck, UserPlus, Users } from "lucide-react";
import type { AuthUser } from "@/lib/api";

interface AdminCoordinatorsTabProps {
  coordinators: AuthUser[];
  submitting: boolean;
  onOpenCreate: () => void;
  onToggleStatus: (coord: AuthUser) => void;
}

export function AdminCoordinatorsTab({
  coordinators,
  submitting,
  onOpenCreate,
  onToggleStatus,
}: AdminCoordinatorsTabProps) {
  return (
    <section className="liquid-glass rounded-2xl border border-white/85 p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Danh sách Điều phối viên ({coordinators.length})
            </h2>
            <p className="text-xs text-slate-500">
              Tài khoản ĐPV đăng nhập tại /login và điều hành chuyến tại /coordinator.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenCreate}
          className="liquid-glass-orange inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Thêm ĐPV</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {coordinators.map((c) => (
          <div
            key={c.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/85 bg-white/65 p-3.5 transition hover:bg-white"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-xs font-bold text-[#F37021]">
                <UserCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{c.fullName}</p>
                <p className="text-xs text-slate-500">{c.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  c.active
                    ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                    : "border-rose-200 bg-rose-100 text-rose-700"
                }`}
              >
                {c.active ? "Hoạt động" : "Đã khóa"}
              </span>
              <button
                type="button"
                disabled={submitting}
                onClick={() => onToggleStatus(c)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                {c.active ? "Khóa tài khoản" : "Mở khóa"}
              </button>
            </div>
          </div>
        ))}
        {coordinators.length === 0 && (
          <p className="py-6 text-center text-xs text-slate-500">
            Chưa có tài khoản Điều phối viên nào.
          </p>
        )}
      </div>
    </section>
  );
}
