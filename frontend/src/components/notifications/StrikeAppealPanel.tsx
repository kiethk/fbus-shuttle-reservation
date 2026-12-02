"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { apiFetch, AuthUser } from "@/lib/api";
import { formatDateTimeVN } from "@/lib/format";
import {
  AppealItem,
  getEffectiveStrikes,
  isUserLocked,
} from "@/types/student";

export function StrikeAppealPanel({ user }: { user: AuthUser }) {
  const locked = isUserLocked(user);
  const effectiveStrikes = getEffectiveStrikes(user);

  const [appeals, setAppeals] = useState<AppealItem[]>([]);
  const [loadingAppeals, setLoadingAppeals] = useState(true);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadAppeals = useCallback(async () => {
    setLoadingAppeals(true);
    try {
      const list = await apiFetch<AppealItem[]>("/api/appeals/my");
      setAppeals(Array.isArray(list) ? list : []);
    } catch {
      // Keep empty list if endpoint unavailable
    } finally {
      setLoadingAppeals(false);
    }
  }, []);

  useEffect(() => {
    void loadAppeals();
  }, [loadAppeals]);

  const pendingAppeal = appeals.find((a) => a.status === "PENDING");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    const trimmed = reason.trim();
    if (trimmed.length < 10 || trimmed.length > 500) {
      setError("Lý do khiếu nại phải từ 10 đến 500 ký tự.");
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch<AppealItem>("/api/appeals", {
        method: "POST",
        body: JSON.stringify({ reason: trimmed }),
      });
      setReason("");
      setSuccessMsg("Đã gửi đơn xin mở khóa tới Quản trị viên.");
      await loadAppeals();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gửi đơn thất bại");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section id="appeals" className="space-y-5">
      {/* Strike Status Card */}
      <div className="fbus-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                locked
                  ? "bg-rose-50 text-rose-600"
                  : effectiveStrikes > 0
                    ? "bg-amber-50 text-amber-600"
                    : "bg-emerald-50 text-emerald-600"
              }`}
            >
              {locked ? (
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0F172A]">
                Trạng thái Strike
              </h2>
              <p className="text-xs text-slate-500">
                {locked
                  ? "Tài khoản đang bị khóa đặt chỗ online"
                  : effectiveStrikes > 0
                    ? "Cảnh báo vi phạm quy định đi xe"
                    : "Tài khoản hoạt động tốt"}
              </p>
            </div>
          </div>

          <span
            className={`font-mono text-lg font-extrabold ${
              locked
                ? "text-rose-600"
                : effectiveStrikes > 0
                  ? "text-amber-700"
                  : "text-emerald-700"
            }`}
          >
            {effectiveStrikes}/3
          </span>
        </div>

        {/* 3-Bar Strike Meter */}
        <div
          className="mt-4 grid grid-cols-3 gap-2"
          role="img"
          aria-label={`Điểm vi phạm hiện tại: ${effectiveStrikes} trên 3 Strike`}
        >
          {[1, 2, 3].map((slot) => {
            const filled = effectiveStrikes >= slot;
            return (
              <div
                key={slot}
                className={`h-2.5 rounded-full transition-colors ${
                  filled
                    ? locked || slot === 3
                      ? "bg-rose-500"
                      : "bg-amber-400"
                    : "bg-slate-200"
                }`}
              />
            );
          })}
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Hủy vé đã xác nhận sau mốc <strong>T-30 phút</strong> hoặc không lên xe (No-show) sẽ
          tính <strong>+1 Strike</strong>. Đủ <strong>3 Strike</strong> hệ thống sẽ khóa đặt chỗ
          online trong <strong>7 ngày</strong>.
        </p>

        {locked && user.lockedUntil && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-900">
            <p className="font-bold">
              Khóa đặt chỗ đến{" "}
              <span className="font-mono">{formatDateTimeVN(user.lockedUntil)}</span>
            </p>
            <p className="mt-1 text-rose-700">
              Trong thời gian này bạn vẫn có thể ra bến vớt chỗ Walk-in nếu xe còn ghế trống và
              còn Thẻ F-BUS.
            </p>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Appeal Form (only when locked, appeals loaded, and no PENDING appeal) */}
        {locked && loadingAppeals && (
          <div className="mt-5 space-y-2.5 border-t border-slate-100 pt-5">
            <div className="fbus-skeleton h-4 w-48 rounded-md" />
            <div className="fbus-skeleton h-24 w-full rounded-xl" />
          </div>
        )}

        {locked && !loadingAppeals && !pendingAppeal && (
          <form onSubmit={handleSubmit} className="mt-5 space-y-3 border-t border-slate-100 pt-5">
            <h3 className="font-display text-sm font-bold text-[#0F172A]">
              Gửi đơn xin mở khóa tài khoản
            </h3>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="inbox-appeal-reason"
                className="mb-1.5 block font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-700"
              >
                Lý do khiếu nại (10–500 ký tự)
              </label>
              <textarea
                id="inbox-appeal-reason"
                rows={4}
                required
                minLength={10}
                maxLength={500}
                placeholder="Trình bày rõ lý do (vd: kẹt xe bất khả kháng, đã báo Điều phối viên tại bến)..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0F172A] outline-none transition focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/15"
              />
              <p className="mt-1 text-right font-mono text-[11px] text-slate-400">
                {reason.trim().length}/500
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#F37021] px-4 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-xs transition hover:bg-[#DC5F14] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{submitting ? "Đang gửi đơn..." : "Gửi đơn xin mở khóa"}</span>
            </button>
          </form>
        )}

        {locked && pendingAppeal && (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
            <p className="font-bold">Đơn xin mở khóa đang chờ Quản trị viên xét duyệt</p>
            <p className="mt-1 text-amber-900">&ldquo;{pendingAppeal.reason}&rdquo;</p>
            <p className="mt-1.5 font-mono text-[11px] text-amber-700">
              Gửi lúc {formatDateTimeVN(pendingAppeal.createdAt)}
            </p>
          </div>
        )}
      </div>

      {/* Appeal History Card */}
      <div className="fbus-card rounded-3xl p-5 sm:p-6">
        <h3 className="font-display text-base font-extrabold text-[#0F172A]">
          Lịch sử đơn khiếu nại
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Theo dõi kết quả xét duyệt và ghi chú từ Quản trị viên
        </p>

        {loadingAppeals ? (
          <div className="mt-4 space-y-2.5">
            <div className="fbus-skeleton h-16 w-full rounded-2xl" />
            <div className="fbus-skeleton h-16 w-full rounded-2xl" />
          </div>
        ) : appeals.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-[#F8FAFC] px-4 py-6 text-center text-xs text-slate-500">
            Bạn chưa gửi đơn khiếu nại Strike nào.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {appeals.map((appeal) => (
              <li
                key={appeal.id}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge status={appeal.status} />
                  <span className="font-mono text-[11px] text-slate-400">
                    {formatDateTimeVN(appeal.createdAt)}
                  </span>
                </div>
                <p className="mt-2 leading-relaxed text-[#0F172A]">{appeal.reason}</p>
                {appeal.adminNote && (
                  <div className="mt-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-slate-700">
                    <span className="font-semibold text-[#0F172A]">Phản hồi Admin: </span>
                    <span>{appeal.adminNote}</span>
                    {appeal.reviewedAt && (
                      <span className="ml-2 font-mono text-[10px] text-slate-400">
                        ({formatDateTimeVN(appeal.reviewedAt)})
                      </span>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
