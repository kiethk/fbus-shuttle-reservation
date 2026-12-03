"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { StudentShell } from "@/components/layout/StudentShell";
import { PassOverviewCard } from "@/components/pass/PassOverviewCard";
import { PricingPlanCards } from "@/components/pass/PricingPlanCards";
import { WalletCard } from "@/components/pass/WalletCard";
import { StudentPageSkeleton } from "@/components/ui/Skeleton";
import { useStudentSession } from "@/hooks/useStudentSession";
import { apiFetch } from "@/lib/api";
import { saveCheckoutSession } from "@/lib/checkoutStorage";
import { formatDateVN } from "@/lib/format";
import type {
  CheckoutResponse,
  PassPlan,
  PassStatusResponse,
} from "@/types/student";

export default function PassPage() {
  const router = useRouter();
  const { user, pass, walletBalance, loading, refreshPass, refreshWallet } =
    useStudentSession();

  const [loadingPlan, setLoadingPlan] = useState<PassPlan | null>(null);
  const [checkingPending, setCheckingPending] = useState(false);
  const [refreshingWallet, setRefreshingWallet] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const verifyOrderCode = useCallback(
    async (orderCode: number) => {
      setError("");
      setNotice("");
      setSuccessMsg("");
      setCheckingPending(true);
      try {
        const res = await apiFetch<PassStatusResponse>(
          `/api/passes/status/${orderCode}`,
        );
        if (res.status === "PAID") {
          await refreshPass();
          window.dispatchEvent(new Event("fbus:pass-updated"));
          setSuccessMsg(
            res.validUntil
              ? `Thanh toán thành công đơn #${orderCode}! Thẻ có hiệu lực đến ${formatDateVN(res.validUntil)}.`
              : `Thanh toán thành công đơn #${orderCode}!`,
          );
        } else if (res.status === "CANCELLED") {
          await refreshPass();
          setNotice(
            `Đơn #${orderCode} đã bị hủy hoặc hết hạn. Bạn có thể chọn gói mới bên dưới.`,
          );
        } else {
          setNotice(
            `Đơn #${orderCode} vẫn đang chờ thanh toán. Bạn có thể tiếp tục thanh toán hoặc chọn gói mới.`,
          );
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Không kiểm tra được trạng thái giao dịch",
        );
      } finally {
        setCheckingPending(false);
      }
    },
    [refreshPass],
  );

  // Handle return URL from PayOS (supports both `orderCode` and `mockOrderCode`)
  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    const status = params.get("status");
    const rawOrder = params.get("orderCode") || params.get("mockOrderCode");

    if (rawOrder && /^\d+$/.test(rawOrder)) {
      void verifyOrderCode(Number(rawOrder));
    } else if (status === "cancelled") {
      setNotice("Giao dịch thanh toán đã bị hủy. Bạn có thể chọn gói mới bất cứ lúc nào.");
    }

    if (status || rawOrder) {
      window.history.replaceState({}, "", "/pass");
    }
  }, [user, verifyOrderCode]);

  async function handleSelectPlan(plan: PassPlan) {
    setError("");
    setNotice("");
    setSuccessMsg("");
    setLoadingPlan(plan);
    try {
      const res = await apiFetch<CheckoutResponse>("/api/passes/checkout", {
        method: "POST",
        body: JSON.stringify({ plan }),
      });

      saveCheckoutSession({
        orderCode: res.orderCode,
        purpose: "pass",
        plan,
        amount: res.amount,
        checkoutUrl: res.checkoutUrl,
        qrCode: res.qrCode,
        mockMode: res.mockMode,
        createdAt: new Date().toISOString(),
      });

      await refreshPass();
      router.push(`/pass/checkout?orderCode=${res.orderCode}&purpose=pass`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Không thể tạo giao dịch thanh toán",
      );
      setLoadingPlan(null);
    }
  }

  async function handleRefreshWallet() {
    setRefreshingWallet(true);
    await refreshWallet();
    setRefreshingWallet(false);
  }

  if (loading || !user) {
    return <StudentPageSkeleton title="Đang tải Thẻ F-BUS & Ví..." />;
  }

  return (
    <StudentShell
      user={user}
      passInfo={pass}
      walletBalance={walletBalance}
      breadcrumb="Thẻ F-BUS & Ví"
      title="Thẻ sinh viên & Ví F-BUS"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{successMsg}</span>
            </div>
            <Link
              href="/trips"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white transition hover:bg-emerald-800"
            >
              <span>Đặt chuyến ngay</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {/* Pending Order Banner */}
        {pass?.pendingOrder && (
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 sm:flex-row sm:items-center">
            <div className="text-sm text-amber-950">
              <p className="font-semibold">
                Bạn đang có giao dịch chờ thanh toán{" "}
                <span className="font-mono font-bold">#{pass.pendingOrder}</span>
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Tiếp tục quét mã QR chuyển khoản hoặc kiểm tra nếu bạn vừa chuyển khoản xong.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={checkingPending}
                onClick={() => void verifyOrderCode(pass.pendingOrder!)}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-amber-300 bg-white px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
              >
                {checkingPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{checkingPending ? "Đang kiểm tra..." : "Kiểm tra thanh toán"}</span>
              </button>
              <Link
                href={`/pass/checkout?orderCode=${pass.pendingOrder}&purpose=pass`}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 font-[family-name:var(--font-ui)] text-xs font-bold text-white transition hover:bg-slate-800"
              >
                <span>Tiếp tục thanh toán</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}

        {/* Asymmetric Top Grid: Pass Overview (7 cols) + Internal Wallet (5 cols) */}
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <PassOverviewCard user={user} passInfo={pass} />
          </div>
          <div className="lg:col-span-5">
            <WalletCard
              balance={walletBalance}
              loading={refreshingWallet}
              onRefresh={handleRefreshWallet}
            />
          </div>
        </div>

        {/* 2-Column Plan Selection */}
        <PricingPlanCards
          hasActivePass={Boolean(pass?.hasPass)}
          loadingPlan={loadingPlan}
          onSelectPlan={handleSelectPlan}
        />

        {/* Policy & Waitlist Guide */}
        <details className="group rounded-xl border border-slate-200 bg-white">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-sm font-bold text-[#0F172A] select-none [&::-webkit-details-marker]:hidden">
            <span>Xem chi tiết chính sách hoàn tiền, hàng chờ &amp; lưu ý đặt chỗ</span>
            <span className="text-xs font-medium text-slate-500 transition group-open:rotate-180">
              ▾
            </span>
          </summary>
          <ul className="divide-y divide-slate-100 border-t border-slate-100 px-5 py-2 text-xs leading-relaxed text-slate-600">
            <li className="py-2.5">
              <strong className="text-[#0F172A]">Đặt vé &amp; thanh toán:</strong> Yêu cầu có Thẻ
              còn hạn hoặc Ví đủ giá vé theo lượt (7.000₫, vé lượt mở đặt trong vòng 48 giờ trước
              giờ xe chạy).
            </li>
            <li className="py-2.5">
              <strong className="text-[#0F172A]">Hủy vé &amp; hoàn tiền:</strong> Hủy trước{" "}
              <strong className="text-[#0F172A]">30 phút</strong> so với giờ xe qua trạm đón được
              miễn phạt và hoàn 7.000₫ vào Ví F-BUS.
            </li>
            <li className="py-2.5">
              <strong className="text-[#0F172A]">Vi phạm &amp; khóa đặt chỗ:</strong> Hủy trong vòng{" "}
              <strong className="text-[#0F172A]">30 phút</strong> cuối hoặc không lên xe khi xe rời
              trạm bị tính <strong className="text-[#0F172A]">1 lần vi phạm</strong> và không hoàn
              tiền. Đủ 3 lần sẽ tạm khóa đặt chỗ 7 ngày.
            </li>
            <li className="py-2.5">
              <strong className="text-[#0F172A]">Cơ chế hàng chờ:</strong> Đăng ký miễn phí, hủy lúc
              nào cũng không tính vi phạm. Khi có ghế trống, hệ thống tự động đôn theo thứ tự đăng
              ký nếu bạn có Thẻ còn hạn hoặc Ví đủ 7.000₫.
            </li>
          </ul>
        </details>
      </div>
    </StudentShell>
  );
}
