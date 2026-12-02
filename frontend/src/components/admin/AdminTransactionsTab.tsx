"use client";

import { Receipt } from "lucide-react";
import { formatDateTimeVN, formatVnd } from "@/lib/format";
import type { PagedResponse, TransactionRow } from "@/types/admin";

interface AdminTransactionsTabProps {
  txData: PagedResponse<TransactionRow>;
  txStatus: string;
  txPage: number;
  onStatusChange: (status: string) => void;
  onPageChange: (page: number) => void;
}

export function AdminTransactionsTab({
  txData,
  txStatus,
  txPage,
  onStatusChange,
  onPageChange,
}: AdminTransactionsTabProps) {
  return (
    <section className="liquid-glass rounded-2xl border border-white/85 p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600">
            <Receipt className="h-4 w-4" />
          </div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Đối soát Giao dịch PayOS ({txData.total})
          </h2>
        </div>
        <div className="flex gap-1 rounded-xl border border-slate-200/60 bg-slate-100/80 p-1">
          {["", "PAID", "PENDING", "CANCELLED"].map((st) => (
            <button
              key={st || "all"}
              type="button"
              onClick={() => onStatusChange(st)}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                txStatus === st
                  ? "bg-white text-[#F37021] shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {st || "Tất cả"}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200/80 text-[11px] uppercase text-slate-500">
              <th className="py-2.5 pr-4">Order Code</th>
              <th className="py-2.5 pr-4">Sinh viên</th>
              <th className="py-2.5 pr-4">Số tiền</th>
              <th className="py-2.5 pr-4">Trạng thái</th>
              <th className="py-2.5">Thời gian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/60">
            {txData.items.map((t) => (
              <tr key={t.id} className="hover:bg-white/60">
                <td className="py-3 pr-4 font-mono font-bold text-slate-900">#{t.orderCode}</td>
                <td className="py-3 pr-4">
                  <span className="font-semibold text-slate-900">{t.fullName}</span>{" "}
                  <span className="font-mono text-slate-500">({t.studentId ?? "—"})</span>
                </td>
                <td className="py-3 pr-4 font-bold text-slate-900">{formatVnd(t.amount)}</td>
                <td className="py-3 pr-4">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                      t.status === "PAID"
                        ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                        : t.status === "PENDING"
                          ? "border-amber-200 bg-amber-100 text-amber-700"
                          : "border-slate-200 bg-slate-100 text-slate-600"
                    }`}
                  >
                    {t.status}
                  </span>
                </td>
                <td className="py-3 text-slate-500">
                  {formatDateTimeVN(t.paidAt ?? t.createdAt)}
                </td>
              </tr>
            ))}
            {txData.items.length === 0 && (
              <tr>
                <td colSpan={5} className="py-6 text-center text-slate-500">
                  Không có giao dịch nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
        <span>Trang {txPage + 1}</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={txPage === 0}
            onClick={() => onPageChange(Math.max(0, txPage - 1))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold disabled:opacity-40"
          >
            Trước
          </button>
          <button
            type="button"
            disabled={(txPage + 1) * 10 >= txData.total}
            onClick={() => onPageChange(txPage + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      </div>
    </section>
  );
}
