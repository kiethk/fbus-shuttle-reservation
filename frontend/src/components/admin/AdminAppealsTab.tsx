"use client";

import { useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  History,
  Hourglass,
  LockOpen,
  Receipt,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  X,
  XCircle,
} from "lucide-react";
import { formatDateTimeVN, formatVnd } from "@/lib/format";
import type {
  AdminAppealRow,
  AdminTab,
  AuditLogRow,
  StrikeUserRow,
  SystemConfigMap,
  TransactionRow,
} from "@/types/admin";

const AVATAR_GRADIENTS = [
  "from-amber-500 to-orange-400",
  "from-sky-500 to-indigo-500",
  "from-pink-500 to-rose-400",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface AdminAppealsTabProps {
  filteredAppeals: AdminAppealRow[];
  appealSearch: string;
  onAppealSearchChange: (val: string) => void;
  appealStatus: string;
  onAppealStatusChange: (status: string) => void;
  strikes: StrikeUserRow[];
  quickTransactions: TransactionRow[];
  quickTxFilter: "" | "PAID" | "PENDING";
  onQuickTxFilterChange: (val: "" | "PAID" | "PENDING") => void;
  configs: SystemConfigMap;
  onConfigChange: (key: string, value: string) => void;
  auditItems: AuditLogRow[];
  submitting: boolean;
  onReviewAppeal: (appeal: AdminAppealRow, action: "APPROVE" | "REJECT", note?: string) => void;
  onStartReject: (appeal: AdminAppealRow) => void;
  onResetStrike: (student: StrikeUserRow, reason?: string) => Promise<void>;
  onSaveConfigs: () => void;
  onNavigateTab: (tab: AdminTab) => void;
}

export function AdminAppealsTab({
  filteredAppeals,
  appealSearch,
  onAppealSearchChange,
  appealStatus,
  onAppealStatusChange,
  strikes,
  quickTransactions,
  quickTxFilter,
  onQuickTxFilterChange,
  configs,
  onConfigChange,
  auditItems,
  submitting,
  onReviewAppeal,
  onStartReject,
  onResetStrike,
  onSaveConfigs,
  onNavigateTab,
}: AdminAppealsTabProps) {
  const [resettingUser, setResettingUser] = useState<StrikeUserRow | null>(null);
  const [resetReason, setResetReason] = useState("");

  async function submitResetStrike(student: StrikeUserRow) {
    await onResetStrike(student, resetReason.trim() || undefined);
    setResettingUser(null);
    setResetReason("");
  }

  return (
    <div className="space-y-6">
      {/* MAIN LIQUID GLASS CARD — XÉT DUYỆT ĐƠN MỞ KHÓA STRIKE */}
      <section className="liquid-glass rounded-2xl border border-white/85 p-6">
        <div className="mb-5 flex flex-col justify-between gap-4 border-b border-slate-200/70 pb-5 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Xét duyệt Đơn mở khóa Strike (strike_appeals)
              </h2>
              <span className="rounded-full border border-orange-200 bg-orange-100 px-2 py-0.5 text-xs font-bold text-[#F37021]">
                {filteredAppeals.length} đơn
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Sinh viên bị khóa đặt chỗ online 7 ngày do dính 3/3 Strike gửi đơn khiếu nại kèm lý do
              bất khả kháng.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm MSSV, tên SV..."
                value={appealSearch}
                onChange={(e) => onAppealSearchChange(e.target.value)}
                className="w-48 rounded-xl border border-slate-200 bg-white/75 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#F37021] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
              />
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200/60 bg-slate-100/80 p-1 text-xs font-semibold">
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
                  className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
                    appealStatus === f.id
                      ? "bg-white font-bold text-[#F37021] shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3.5">
          {filteredAppeals.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              Không có đơn xin mở khóa nào trong mục này.
            </p>
          ) : (
            filteredAppeals.map((a, idx) => (
              <div
                key={a.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-white/85 bg-white/65 p-4 transition-all hover:bg-white/95 hover:shadow-md lg:flex-row lg:items-center"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3.5">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr font-display text-sm font-bold text-white shadow-sm ${
                      AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length]
                    }`}
                  >
                    {getInitials(a.fullName)}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{a.fullName}</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
                        {a.studentId ?? "SV"}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                          a.status === "PENDING"
                            ? "border-rose-200 bg-rose-100 text-rose-700"
                            : a.status === "APPROVED"
                              ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                              : "border-slate-200 bg-slate-100 text-slate-700"
                        }`}
                      >
                        {a.status === "PENDING" ? "Chờ duyệt" : a.status}
                      </span>
                      <span className="text-xs text-slate-400">
                        • {a.email} · {formatDateTimeVN(a.createdAt)}
                      </span>
                    </div>

                    <div className="rounded-lg border border-slate-200/60 bg-slate-50/85 p-2.5 text-xs leading-relaxed text-slate-600">
                      <span className="font-semibold text-slate-800">Lý do:</span> &ldquo;{a.reason}
                      &rdquo;
                      {a.adminNote && (
                        <span className="mt-1 block text-[11px] text-slate-500">
                          <strong>Ghi chú Admin:</strong> {a.adminNote}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {a.status === "PENDING" && (
                  <div className="flex shrink-0 items-center gap-2 self-end lg:self-center">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => onReviewAppeal(a, "APPROVE")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all hover:bg-emerald-500 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Duyệt mở khóa</span>
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => onStartReject(a)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-600 transition-all hover:bg-rose-50 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Từ chối</span>
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-3 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            <span>
              Khi &ldquo;Duyệt mở khóa&rdquo;, hệ thống sẽ reset Strike về 0/3 và gửi thông báo
              In-app tới sinh viên.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onAppealStatusChange("")}
            className="inline-flex items-center gap-1 font-semibold text-[#F37021] hover:underline"
          >
            <span>Xem tất cả đơn đã xử lý</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* MANUAL STRIKE RESET CARD (BE /api/admin/strikes) */}
      <section className="liquid-glass rounded-2xl border border-white/85 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900">
                Sinh viên đang có Strike / Bị khóa (Mở khóa thủ công)
              </h3>
              <p className="text-[11px] text-slate-500">
                Đặt lại Strike về 0 và mở khóa đặt chỗ ngay cả khi sinh viên chưa gửi đơn appeal
              </p>
            </div>
          </div>
          <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700">
            {strikes.length} tài khoản
          </span>
        </div>

        <div className="space-y-2.5">
          {strikes.length === 0 ? (
            <p className="py-5 text-center text-xs text-slate-500">
              Hiện không có sinh viên nào bị ghi nhận Strike hoặc khóa đặt chỗ.
            </p>
          ) : (
            strikes.map((st) => {
              const isLocked = Boolean(
                st.lockedUntil && new Date(st.lockedUntil).getTime() > Date.now(),
              );
              const isConfirming = resettingUser?.id === st.id;

              return (
                <div
                  key={st.id}
                  className="rounded-xl border border-white/85 bg-white/65 p-3.5 transition hover:bg-white"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {st.studentId ?? "SV"}
                        </span>
                        <span className="text-sm font-bold text-slate-900">{st.fullName}</span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {st.strikeCount} Strike
                        </span>
                        {isLocked && st.lockedUntil && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            Khóa đến {formatDateTimeVN(st.lockedUntil)}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">{st.email}</p>
                    </div>

                    {!isConfirming && (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => {
                          setResettingUser(st);
                          setResetReason("");
                        }}
                        className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        <LockOpen className="h-3.5 w-3.5" />
                        <span>Mở khóa / Reset Strike</span>
                      </button>
                    )}
                  </div>

                  {isConfirming && (
                    <div className="mt-3 flex flex-col gap-2 border-t border-slate-200/60 pt-3 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        maxLength={500}
                        placeholder="Lý do mở khóa thủ công (tùy chọn)..."
                        value={resetReason}
                        onChange={(e) => setResetReason(e.target.value)}
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-[#F37021] focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => setResettingUser(null)}
                          className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-black/5"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => submitResetStrike(st)}
                          className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {submitting ? "Đang mở..." : "Xác nhận reset"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* ROW 3: 2-COLUMN COMPACT ADMIN OVERVIEW GRID */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* LEFT CARD: Đối soát Giao dịch PayOS gần đây */}
        <section className="liquid-glass flex flex-col justify-between rounded-2xl border border-white/85 p-6">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600">
                  <Receipt className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Đối soát Giao dịch PayOS gần đây
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Đồng bộ tự động qua Webhook PayOS tức thì
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 rounded-xl border border-slate-200/60 bg-slate-100/80 p-1 text-[11px] font-semibold">
                {(
                  [
                    { id: "", label: "Tất cả" },
                    { id: "PAID", label: "PAID" },
                    { id: "PENDING", label: "PENDING" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id || "all"}
                    type="button"
                    onClick={() => onQuickTxFilterChange(f.id)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      quickTxFilter === f.id
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {quickTransactions.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-white/85 bg-white/65 p-3 transition-all hover:bg-white"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        t.status === "PAID"
                          ? "bg-emerald-50 text-emerald-600"
                          : t.status === "PENDING"
                            ? "bg-amber-50 text-amber-600"
                            : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {t.status === "PAID" ? (
                        <Check className="h-4 w-4" />
                      ) : t.status === "PENDING" ? (
                        <Hourglass className="h-4 w-4" />
                      ) : (
                        <X className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-xs font-bold ${
                            t.status === "CANCELLED" ? "text-slate-500" : "text-slate-900"
                          }`}
                        >
                          #{t.orderCode}
                        </span>
                        <span className="text-xs text-slate-400">•</span>
                        <span className="font-mono text-xs font-semibold text-slate-600">
                          {t.studentId ?? "—"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        {t.fullName} · {formatDateTimeVN(t.paidAt ?? t.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <div
                      className={`font-display text-xs font-bold ${
                        t.status === "CANCELLED" ? "text-slate-400 line-through" : "text-slate-900"
                      }`}
                    >
                      {formatVnd(t.amount)}
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.2 text-[10px] font-extrabold ${
                        t.status === "PAID"
                          ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                          : t.status === "PENDING"
                            ? "border-amber-200 bg-amber-100 text-amber-700"
                            : "border-slate-200 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                </div>
              ))}
              {quickTransactions.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-500">
                  Không có giao dịch PayOS nào khớp bộ lọc.
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 pt-4 text-xs">
            <span className="text-slate-400">Tự động kiểm tra Webhook 3s/lần</span>
            <button
              type="button"
              onClick={() => onNavigateTab("transactions")}
              className="inline-flex items-center gap-1 font-semibold text-[#F37021] hover:underline"
            >
              <span>Xem toàn bộ giao dịch</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>

        {/* RIGHT CARD: Cấu hình hệ thống (system_configs) & Audit Log */}
        <section className="liquid-glass flex flex-col justify-between rounded-2xl border border-white/85 p-6">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-600">
                  <Sliders className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Cấu hình hệ thống (system_configs) &amp; Audit Log
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Tham số quy định thời gian, giá vé &amp; chính sách Strike
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={onSaveConfigs}
                className="liquid-glass-orange rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
              >
                {submitting ? "Đang lưu..." : "Lưu cấu hình"}
              </button>
            </div>

            <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Giá thẻ tháng (VNĐ)
                </span>
                <input
                  type="text"
                  value={configs.pass_price ?? ""}
                  onChange={(e) => onConfigChange("pass_price", e.target.value)}
                  className="w-full border-0 bg-transparent p-0 font-mono text-xs font-bold text-slate-900 focus:outline-none"
                />
              </label>
              <label className="rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Cảnh báo (phút T-)
                </span>
                <input
                  type="text"
                  value={configs.cutoff_warn_mins ?? ""}
                  onChange={(e) => onConfigChange("cutoff_warn_mins", e.target.value)}
                  className="w-full border-0 bg-transparent p-0 font-mono text-xs font-bold text-slate-900 focus:outline-none"
                />
              </label>
              <label className="rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Hạn hủy (phút T-)
                </span>
                <input
                  type="text"
                  value={configs.cutoff_cancel_mins ?? ""}
                  onChange={(e) => onConfigChange("cutoff_cancel_mins", e.target.value)}
                  className="w-full border-0 bg-transparent p-0 font-mono text-xs font-bold text-slate-900 focus:outline-none"
                />
              </label>
              <label className="rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Mở Boarding (phút)
                </span>
                <input
                  type="text"
                  value={configs.boarding_open_mins ?? ""}
                  onChange={(e) => onConfigChange("boarding_open_mins", e.target.value)}
                  className="w-full border-0 bg-transparent p-0 font-mono text-xs font-bold text-slate-900 focus:outline-none"
                />
              </label>
              <label className="col-span-2 rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Ngưỡng Strike / Số ngày khóa
                </span>
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-slate-900">
                  <input
                    type="text"
                    value={configs.max_strikes ?? ""}
                    onChange={(e) => onConfigChange("max_strikes", e.target.value)}
                    className="w-10 border-b border-slate-300 bg-transparent p-0 text-center focus:border-[#F37021] focus:outline-none"
                  />
                  <span className="font-sans font-medium text-slate-500">lần / khóa</span>
                  <input
                    type="text"
                    value={configs.lock_duration_days ?? ""}
                    onChange={(e) => onConfigChange("lock_duration_days", e.target.value)}
                    className="w-10 border-b border-slate-300 bg-transparent p-0 text-center focus:border-[#F37021] focus:outline-none"
                  />
                  <span className="font-sans font-medium text-slate-500">ngày</span>
                </div>
              </label>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <FileText className="h-3.5 w-3.5 text-slate-400" />
                  <span>Audit Log gần nhất</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  {auditItems.slice(0, 2).length} thao tác vừa ghi nhận
                </span>
              </div>
              <div className="space-y-2">
                {auditItems.slice(0, 2).map((log, i) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/90 p-2.5 text-xs"
                  >
                    <History
                      className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                        i === 0 ? "text-[#F37021]" : "text-sky-600"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-slate-800">
                        <span className="font-bold text-slate-900">{log.actorEmail}</span> ·{" "}
                        <span className="font-mono text-[11px] font-semibold text-[#F37021]">
                          {log.action} {log.entityType}
                        </span>
                      </div>
                      <p className="truncate text-[11px] text-slate-500">
                        {log.reason || formatDateTimeVN(log.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
                {auditItems.length === 0 && (
                  <p className="py-2 text-center text-xs text-slate-500">
                    Chưa có nhật ký Audit Log.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 pt-4 text-xs">
            <span className="text-slate-400">Ghi nhận mọi thay đổi hệ thống</span>
            <button
              type="button"
              onClick={() => onNavigateTab("audit-logs")}
              className="inline-flex items-center gap-1 font-semibold text-[#F37021] hover:underline"
            >
              <span>Xem toàn bộ Audit Trail</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
