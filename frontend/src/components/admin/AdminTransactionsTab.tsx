"use client";

import { CreditCard, Receipt, Wallet } from "lucide-react";
import { formatDateTimeVN, formatVnd } from "@/lib/format";
import type { PagedResponse, TransactionRow } from "@/types/admin";

interface AdminTransactionsTabProps {
  txData: PagedResponse<TransactionRow>;
  txStatus: string;
  txPage: number;
  totalRevenuePaid?: number;
  activePassesCount?: number;
  onStatusChange: (status: string) => void;
  onPageChange: (page: number) => void;
}

const TX_STATUS_LABELS: Record<string, string> = {
  "": "Tất cả",
  PAID: "Đã thanh toán",
  PENDING: "Chờ thanh toán",
  CANCELLED: "Đã hủy / Hết hạn",
};

export function AdminTransactionsTab({
  txData,
  txStatus,
  txPage,
  totalRevenuePaid,
  activePassesCount,
  onStatusChange,
  onPageChange,
}: AdminTransactionsTabProps) {
  const totalPages = Math.max(1, Math.ceil(txData.total / 10));

  return (
    <div className="space-y-5">
      {totalRevenuePaid !== undefined && activePassesCount !== undefined && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="fbus-card flex items-center justify-between rounded-2xl p-5">
            <div>
              <p className="text-xs font-semibold text-slate-500">Tổng doanh thu đã đối soát</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
                {formatVnd(totalRevenuePaid)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div className="fbus-card flex items-center justify-between rounded-2xl p-5">
            <div>
              <p className="text-xs font-semibold text-slate-500">Thẻ F-BUS đang còn hiệu lực</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
                {activePassesCount} sinh viên
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
              <CreditCard className="h-5 w-5" />
            </div>
          </div>
        </section>
      )}

      <section className="fbus-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Receipt className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#0F172A]">
                Lịch sử giao dịch ({txData.total})
              </h2>
              <p className="text-xs text-slate-500">
                Đối soát thanh toán Thẻ tháng, Thẻ tuần, Vé lượt và Nạp ví sinh viên.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {["", "PAID", "PENDING", "CANCELLED"].map((st) => (
              <button
                key={st || "all"}
                type="button"
                onClick={() => onStatusChange(st)}
                className={`h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold transition ${
                  txStatus === st
                    ? "bg-white font-bold text-[#EA580C] shadow-2xs"
                    : "text-slate-600 hover:text-[#0F172A]"
                }`}
              >
                {TX_STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-400">
                <th className="py-2.5 pr-4">Mã giao dịch</th>
                <th className="py-2.5 pr-4">Sinh viên</th>
                <th className="py-2.5 pr-4">Số tiền</th>
                <th className="py-2.5 pr-4">Trạng thái</th>
                <th className="py-2.5">Thời gian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {txData.items.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-mono font-bold text-[#0F172A]">#{t.orderCode}</td>
                  <td className="py-3 pr-4">
                    <span className="font-semibold text-[#0F172A]">{t.fullName}</span>{" "}
                    <span className="font-mono text-slate-500">({t.studentId ?? "—"})</span>
                  </td>
                  <td className="py-3 pr-4 font-mono font-bold text-[#0F172A]">
                    {formatVnd(t.amount)}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        t.status === "PAID"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : t.status === "PENDING"
                            ? "border-amber-200 bg-amber-50 text-amber-700"
                            : "border-slate-200 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {TX_STATUS_LABELS[t.status] ?? t.status}
                    </span>
                  </td>
                  <td className="py-3 font-mono text-slate-500">
                    {formatDateTimeVN(t.paidAt ?? t.createdAt)}
                  </td>
                </tr>
              ))}
              {txData.items.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Không có giao dịch nào trong mục này.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            Trang <strong className="text-[#0F172A]">{txPage + 1}</strong> / {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={txPage === 0}
              onClick={() => onPageChange(Math.max(0, txPage - 1))}
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Trước
            </button>
            <button
              type="button"
              disabled={(txPage + 1) * 10 >= txData.total}
              onClick={() => onPageChange(txPage + 1)}
              className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Sau
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
