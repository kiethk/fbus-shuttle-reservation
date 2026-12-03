"use client";

import { useState } from "react";
import {
  Check,
  LockOpen,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatDateTimeVN } from "@/lib/format";
import type { AdminAppealRow, StrikeUserRow } from "@/types/admin";

interface AdminAppealsTabProps {
  filteredAppeals: AdminAppealRow[];
  appealSearch: string;
  onAppealSearchChange: (val: string) => void;
  appealStatus: string;
  onAppealStatusChange: (status: string) => void;
  strikes: StrikeUserRow[];
  submitting: boolean;
  onReviewAppeal: (appeal: AdminAppealRow, action: "APPROVE" | "REJECT", note?: string) => void;
  onStartReject: (appeal: AdminAppealRow) => void;
  onResetStrike: (student: StrikeUserRow, reason?: string) => Promise<void>;
}

const APPEAL_STATUS_LABELS: Record<string, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
};

export function AdminAppealsTab({
  filteredAppeals,
  appealSearch,
  onAppealSearchChange,
  appealStatus,
  onAppealStatusChange,
  strikes,
  submitting,
  onReviewAppeal,
  onStartReject,
  onResetStrike,
}: AdminAppealsTabProps) {
  const [resettingUser, setResettingUser] = useState<StrikeUserRow | null>(null);
  const [resetReason, setResetReason] = useState("");

  async function submitResetStrike(student: StrikeUserRow) {
    await onResetStrike(student, resetReason.trim() || undefined);
    setResettingUser(null);
    setResetReason("");
  }

  return (
    <div className="space-y-5">
      {/* 1. Pending / Historical Appeals */}
      <section className="fbus-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                Xét duyệt đơn xin mở khóa ({filteredAppeals.length})
              </h2>
              <p className="text-xs text-slate-500">
                Sinh viên bị khóa đặt chỗ do vi phạm 3 lần gửi đơn giải trình để xin mở khóa sớm.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm MSSV, tên SV..."
                value={appealSearch}
                onChange={(e) => onAppealSearchChange(e.target.value)}
                className="h-9 w-48 rounded-xl border border-slate-300 bg-white pr-3 pl-8 text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
              {[
                { id: "PENDING", label: "Chờ duyệt" },
                { id: "APPROVED", label: "Đã duyệt" },
                { id: "REJECTED", label: "Từ chối" },
                { id: "", label: "Tất cả" },
              ].map((f) => (
                <button
                  key={f.id || "all"}
                  type="button"
                  onClick={() => onAppealStatusChange(f.id)}
                  className={`h-7 cursor-pointer rounded-lg px-2.5 text-[11px] transition ${
                    appealStatus === f.id
                      ? "bg-white font-bold text-[#EA580C] shadow-2xs"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {filteredAppeals.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Không có đơn xin mở khóa nào trong mục này.
            </p>
          ) : (
            filteredAppeals.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#0F172A]">{a.fullName}</span>
                      <span className="font-mono text-xs text-slate-500">
                        {a.studentId ?? a.email}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          a.status === "PENDING"
                            ? "bg-amber-50 text-amber-700"
                            : a.status === "APPROVED"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {APPEAL_STATUS_LABELS[a.status] ?? a.status}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-700">
                      <strong className="text-slate-500">Lý do SV:</strong> {a.reason}
                    </p>

                    {a.adminNote && (
                      <p className="text-xs text-slate-500">
                        <strong>Phản hồi Admin:</strong> {a.adminNote}
                      </p>
                    )}

                    <p className="font-mono text-[11px] text-slate-400">
                      Gửi lúc {formatDateTimeVN(a.createdAt)}
                      {a.reviewedAt ? ` | Xử lý lúc ${formatDateTimeVN(a.reviewedAt)}` : ""}
                    </p>
                  </div>

                  {a.status === "PENDING" && (
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => onReviewAppeal(a, "APPROVE")}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Duyệt mở khóa</span>
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => onStartReject(a)}
                        className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Từ chối</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 2. Locked / High-Strike Students */}
      <section className="fbus-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Sinh viên đang bị khóa / có vi phạm ({strikes.length})
            </h2>
            <p className="text-xs text-slate-500">
              Admin có thể mở khóa thủ công và đặt lại số lần vi phạm về 0 trong trường hợp đặc biệt.
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {strikes.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Hiện không có sinh viên nào bị khóa đặt chỗ.
            </p>
          ) : (
            strikes.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#0F172A]">{s.fullName}</span>
                    <span className="font-mono text-xs text-slate-500">
                      {s.studentId ?? s.email}
                    </span>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                      {s.strikeCount} lần vi phạm
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {s.lockedUntil
                      ? `Khóa đặt chỗ đến ${formatDateTimeVN(s.lockedUntil)}`
                      : "Chưa bị khóa đặt chỗ"}
                  </p>
                </div>

                {resettingUser?.id === s.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={resetReason}
                      onChange={(e) => setResetReason(e.target.value)}
                      placeholder="Nhập lý do mở khóa..."
                      className="h-9 w-52 rounded-xl border border-slate-300 bg-white px-3 text-xs outline-none focus:border-[#2563EB]"
                    />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitResetStrike(s)}
                      className="inline-flex h-9 cursor-pointer items-center rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      Xác nhận
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResettingUser(null);
                        setResetReason("");
                      }}
                      className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setResettingUser(s);
                      setResetReason("");
                    }}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0F172A] transition hover:border-emerald-500 hover:text-emerald-700 disabled:opacity-50"
                  >
                    <LockOpen className="h-3.5 w-3.5" />
                    <span>Mở khóa & xóa vi phạm</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
