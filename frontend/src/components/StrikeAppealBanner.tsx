"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Send, ShieldAlert } from "lucide-react";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { apiFetch, AuthUser } from "@/lib/api";
import { formatDateTimeVN } from "@/lib/format";

interface AppealItem {
  id: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  adminNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export function StrikeAppealBanner({ user }: { user: AuthUser }) {
  const isLocked = Boolean(user.lockedUntil && new Date(user.lockedUntil) > new Date());
  const [appeals, setAppeals] = useState<AppealItem[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedMsg, setSubmittedMsg] = useState("");

  const loadAppeals = useCallback(async () => {
    if (!isLocked) return;
    try {
      const list = await apiFetch<AppealItem[]>("/api/appeals/my");
      setAppeals(list);
    } catch {
      // Ignore if appeals endpoint fails in preview
    }
  }, [isLocked]);

  useEffect(() => {
    loadAppeals();
  }, [loadAppeals]);

  if (!isLocked && user.strikeCount <= 0) return null;

  if (!isLocked) {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs font-medium text-amber-900">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>
          Điểm vi phạm hiện tại: <strong>{user.strikeCount}/3 Strike</strong> (đủ 3 Strike sẽ bị
          khóa đặt chỗ online 7 ngày).
        </span>
      </div>
    );
  }

  const pendingAppeal = appeals.find((a) => a.status === "PENDING");
  const latestRejected = appeals.find((a) => a.status === "REJECTED");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const trimmed = reason.trim();
    if (trimmed.length < 10 || trimmed.length > 500) {
      setError("Lý do phải từ 10 đến 500 ký tự.");
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch<AppealItem>("/api/appeals", {
        method: "POST",
        body: JSON.stringify({ reason: trimmed }),
      });
      setReason("");
      setModalOpen(false);
      setSubmittedMsg("Đã gửi đơn xin mở khóa tới Quản trị viên.");
      await loadAppeals();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gửi đơn thất bại");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50/95 p-4 text-rose-900 shadow-xs"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="space-y-1 text-sm">
              <p className="font-semibold">
                Tài khoản bị khóa đặt chỗ online đến {formatDateTimeVN(user.lockedUntil!)}
              </p>
              <p className="text-xs text-rose-700">
                Bạn vẫn có thể ra bến vớt chỗ Walk-in nếu xe còn ghế trống và còn Thẻ tháng.
              </p>
              {pendingAppeal && (
                <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Đơn mở khóa đang chờ Admin duyệt: &ldquo;{pendingAppeal.reason}&rdquo;
                </p>
              )}
              {!pendingAppeal && latestRejected?.adminNote && (
                <p className="text-xs text-rose-800">
                  Đơn trước bị từ chối: <em>{latestRejected.adminNote}</em>
                </p>
              )}
              {submittedMsg && (
                <p className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {submittedMsg}
                </p>
              )}
            </div>
          </div>

          {!pendingAppeal && (
            <button
              type="button"
              onClick={() => {
                setError("");
                setModalOpen(true);
              }}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-rose-700"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Gửi đơn xin mở khóa</span>
            </button>
          )}
        </div>
      </div>

      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Gửi đơn xin mở khóa Strike"
        subtitle="Admin sẽ xem xét lý do và mở khóa tài khoản nếu hợp lệ"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="appeal-reason" className="block text-sm font-medium text-slate-700">
              Lý do khiếu nại (10–500 ký tự)
            </label>
            <textarea
              id="appeal-reason"
              rows={4}
              required
              minLength={10}
              maxLength={500}
              autoFocus
              placeholder="Ví dụ: Em gặp sự cố kẹt xe đột xuất hoặc đã báo Điều phối viên tại bến..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#F37021] focus:ring-3 focus:ring-[#F37021]/15"
            />
            <p className="mt-1 text-right text-[11px] text-slate-400">
              {reason.trim().length}/500 ký tự
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#F37021] px-4 py-2 text-sm font-semibold text-white hover:bg-[#DC5F14] disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>{submitting ? "Đang gửi..." : "Gửi đơn"}</span>
            </button>
          </div>
        </form>
      </ModalDialog>
    </>
  );
}
