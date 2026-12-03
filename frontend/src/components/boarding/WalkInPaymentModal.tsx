"use client";

import { useEffect, useState } from "react";
import { Banknote, CheckCircle2, Loader2, QrCode, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { apiFetch } from "@/lib/api";
import { formatVnd } from "@/lib/format";

export interface WalkInPaymentPrompt {
  studentId: string;
  fullName: string;
  walletBalance: number;
  amountDue: number;
}

interface QrSession {
  reservationId: string;
  ticketCode: string;
  orderCode: number;
  amount: number;
  qrCode: string;
  checkoutUrl: string;
  mockMode: boolean;
}

interface WalkInPaymentModalProps {
  tripId: string;
  prompt: WalkInPaymentPrompt | null;
  currentStopOrder: number;
  alightingStopOrder?: number;
  onClose: () => void;
  onPaidCash: (ticketCode: string, fullName: string, studentId: string, amount: number) => void;
  onPaidQr: (ticketCode: string) => void;
}

export function WalkInPaymentModal({
  tripId,
  prompt,
  currentStopOrder,
  alightingStopOrder,
  onClose,
  onPaidCash,
  onPaidQr,
}: WalkInPaymentModalProps) {
  const [busyMethod, setBusyMethod] = useState<"CASH" | "QR" | "MOCK" | null>(null);
  const [qrSession, setQrSession] = useState<QrSession | null>(null);
  const [error, setError] = useState("");
  const [paidDone, setPaidDone] = useState(false);

  useEffect(() => {
    setQrSession(null);
    setError("");
    setPaidDone(false);
    setBusyMethod(null);
  }, [prompt]);

  useEffect(() => {
    if (!qrSession || paidDone) return;
    const timer = window.setInterval(async () => {
      try {
        const res = await apiFetch<{ status: string }>(
          `/api/passes/status/${qrSession.orderCode}`,
        );
        if (res.status === "PAID") {
          setPaidDone(true);
          window.clearInterval(timer);
          onPaidQr(qrSession.ticketCode);
        } else if (res.status === "CANCELLED") {
          window.clearInterval(timer);
          setError("Giao dịch chuyển khoản đã bị hủy hoặc hết hạn.");
        }
      } catch {
        // Keep polling transiently
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [qrSession, paidDone, onPaidQr]);

  async function handleMockPay() {
    if (!qrSession) return;
    setBusyMethod("MOCK");
    setError("");
    try {
      const res = await apiFetch<{ status: string }>(
        `/api/passes/mock-pay/${qrSession.orderCode}`,
        { method: "POST" },
      );
      if (res.status === "PAID") {
        setPaidDone(true);
        onPaidQr(qrSession.ticketCode);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể mô phỏng thanh toán.");
    } finally {
      setBusyMethod(null);
    }
  }

  if (!prompt) return null;

  async function handleCash() {
    if (!prompt) return;
    setBusyMethod("CASH");
    setError("");
    try {
      const res = await apiFetch<{
        ticketCode: string;
        fullName: string;
        studentId: string;
        amount: number;
      }>(`/api/coordinator/trips/${tripId}/boarding/walk-in-pay`, {
        method: "POST",
        body: JSON.stringify({
          studentId: prompt.studentId,
          method: "CASH",
          boardingStopOrder: currentStopOrder,
          alightingStopOrder,
        }),
      });
      onPaidCash(res.ticketCode, res.fullName, res.studentId, res.amount);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể xác nhận thu tiền mặt.");
    } finally {
      setBusyMethod(null);
    }
  }

  async function handleCreateQr() {
    if (!prompt) return;
    setBusyMethod("QR");
    setError("");
    try {
      const res = await apiFetch<QrSession>(
        `/api/coordinator/trips/${tripId}/boarding/walk-in-pay`,
        {
          method: "POST",
          body: JSON.stringify({
            studentId: prompt.studentId,
            method: "QR",
            boardingStopOrder: currentStopOrder,
            alightingStopOrder,
          }),
        },
      );
      setQrSession(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tạo mã QR thanh toán.");
    } finally {
      setBusyMethod(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#EA580C]">
              Thu vé lượt tại xe
            </p>
            <h3 className="font-display text-base font-extrabold text-[#0F172A]">
              {prompt.fullName} ({prompt.studentId})
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Chưa có Thẻ F-BUS | Ví hiện có{" "}
              <strong className="font-mono text-[#0F172A]">{formatVnd(prompt.walletBalance)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        {qrSession ? (
          <div className="mt-4 flex flex-col items-center space-y-3 text-center">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              {qrSession.qrCode ? (
                <QRCodeSVG value={qrSession.qrCode} size={200} level="M" />
              ) : (
                <p className="py-12 text-xs text-slate-500">Đang khởi tạo mã QR...</p>
              )}
            </div>
            <div className="space-y-1">
              <p className="font-mono text-lg font-extrabold text-[#EA580C]">
                {formatVnd(qrSession.amount)}
              </p>
              <p className="text-xs text-slate-600">
                Cho sinh viên quét mã QR trên bằng ứng dụng ngân hàng (mã vé{" "}
                <strong className="font-mono">{qrSession.ticketCode}</strong>).
              </p>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                {paidDone ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="text-emerald-700">Đã nhận chuyển khoản!</span>
                  </>
                ) : (
                  <>
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#EA580C]" />
                    <span>Đang chờ chuyển khoản</span>
                  </>
                )}
              </div>
            </div>
            <div className="flex w-full flex-col gap-2 pt-2">
              {qrSession.mockMode && !paidDone && (
                <button
                  type="button"
                  disabled={busyMethod === "MOCK"}
                  onClick={handleMockPay}
                  className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-amber-300 bg-amber-50 text-xs font-bold text-amber-800 transition hover:bg-amber-100 disabled:opacity-60"
                >
                  {busyMethod === "MOCK" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Mô phỏng đã thanh toán (Mock)</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Đóng
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <span className="text-xs font-semibold text-slate-600">Giá vé lượt tại xe</span>
              <span className="font-mono text-lg font-extrabold text-[#0F172A]">
                {formatVnd(prompt.amountDue)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={busyMethod !== null}
                onClick={handleCreateQr}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-60"
              >
                {busyMethod === "QR" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <QrCode className="h-4 w-4" />
                )}
                <span>Tạo mã QR chuyển khoản</span>
              </button>

              <button
                type="button"
                disabled={busyMethod !== null}
                onClick={handleCash}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-4 text-xs font-extrabold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {busyMethod === "CASH" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Banknote className="h-4 w-4" />
                )}
                <span>Thu tiền mặt &amp; Lên xe</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
