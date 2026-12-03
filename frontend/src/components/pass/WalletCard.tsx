"use client";

import Link from "next/link";
import { ArrowRight, RefreshCw, Wallet } from "lucide-react";
import { formatVnd } from "@/lib/format";

export function WalletCard({
  balance,
  loading = false,
  onRefresh,
}: {
  balance: number | null;
  loading?: boolean;
  onRefresh?: () => void;
}) {
  return (
    <section className="fbus-card flex h-full flex-col justify-between rounded-xl p-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-[#F37021]">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Ví F-BUS nội bộ
              </h3>
              <p className="text-xs text-slate-500">Thanh toán vé lượt &amp; nhận hoàn tiền</p>
            </div>
          </div>

          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Cập nhật số dư ví"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-[#0F172A] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </button>
          )}
        </div>

        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-4 py-3.5">
          <p className="font-[family-name:var(--font-ui)] text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            Số dư khả dụng
          </p>
          {balance === null ? (
            <div className="fbus-skeleton mt-1.5 h-8 w-28 rounded-md" />
          ) : (
            <p className="mt-0.5 font-mono text-2xl font-extrabold tracking-tight text-[#0F172A]">
              {formatVnd(balance)}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
        <span>Giá vé lượt: <strong className="font-mono text-[#0F172A]">7.000₫</strong></span>
        <Link
          href="/trips"
          className="inline-flex min-h-11 items-center gap-1 font-[family-name:var(--font-ui)] font-semibold text-[#F37021] hover:text-[#DC5F14] hover:underline"
        >
          <span>Đặt chuyến</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
