"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { StudentShell } from "@/components/layout/StudentShell";
import { PayosQrCheckout } from "@/components/pass/PayosQrCheckout";
import { StudentPageSkeleton } from "@/components/ui/Skeleton";
import { useStudentSession } from "@/hooks/useStudentSession";
import type { CheckoutPurpose } from "@/types/student";

function PassCheckoutContent() {
  const searchParams = useSearchParams();
  const { user, pass, walletBalance, loading } = useStudentSession();

  const rawOrderCode = searchParams.get("orderCode") || searchParams.get("mockOrderCode");
  const rawPurpose = searchParams.get("purpose");
  const purpose: CheckoutPurpose = rawPurpose === "ticket" ? "ticket" : "pass";
  const orderCode =
    rawOrderCode && /^\d+$/.test(rawOrderCode) ? Number(rawOrderCode) : null;

  if (loading || !user) {
    return <StudentPageSkeleton title="Đang tải cổng thanh toán PayOS..." />;
  }

  return (
    <StudentShell
      user={user}
      passInfo={pass}
      walletBalance={walletBalance}
      breadcrumb={purpose === "ticket" ? "Thanh toán vé lượt" : "Thanh toán thẻ F-BUS"}
      title="Cổng thanh toán PayOS VietQR"
    >
      <div className="mx-auto max-w-5xl">
        {orderCode === null ? (
          <div className="fbus-card mx-auto max-w-lg rounded-3xl p-8 text-center">
            <AlertCircle
              className="mx-auto h-10 w-10 text-amber-500"
              aria-hidden="true"
            />
            <h2 className="mt-4 font-display text-lg font-bold text-[#0F172A]">
              Thiếu mã đơn thanh toán
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Vui lòng chọn gói thẻ F-BUS hoặc chọn thanh toán từ danh sách vé của bạn để tạo mã QR
              PayOS hợp lệ.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/pass"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#F37021] px-5 font-[family-name:var(--font-ui)] text-sm font-bold text-white hover:bg-[#DC5F14]"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Về trang Thẻ F-BUS</span>
              </Link>
              <Link
                href="/my-tickets"
                className="inline-flex h-11 items-center rounded-xl border border-slate-300 bg-white px-5 font-[family-name:var(--font-ui)] text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Vé của tôi
              </Link>
            </div>
          </div>
        ) : (
          <PayosQrCheckout orderCode={orderCode} purpose={purpose} />
        )}
      </div>
    </StudentShell>
  );
}

export default function PassCheckoutPage() {
  return (
    <Suspense fallback={<StudentPageSkeleton title="Đang tải cổng thanh toán PayOS..." />}>
      <PassCheckoutContent />
    </Suspense>
  );
}
