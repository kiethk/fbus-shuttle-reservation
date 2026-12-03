"use client";

import { History } from "lucide-react";
import { formatDateTimeVN } from "@/lib/format";
import type { AuditLogRow, PagedResponse } from "@/types/admin";

interface AdminAuditLogsTabProps {
  auditData: PagedResponse<AuditLogRow>;
  auditEntity: string;
  auditPage: number;
  onEntityChange: (entity: string) => void;
  onPageChange: (page: number) => void;
}

const ENTITY_LABELS: Record<string, string> = {
  "": "Tất cả",
  trip: "Chuyến xe",
  appeal: "Khiếu nại",
  user: "Tài khoản",
  config: "Cấu hình",
};

export function AdminAuditLogsTab({
  auditData,
  auditEntity,
  auditPage,
  onEntityChange,
  onPageChange,
}: AdminAuditLogsTabProps) {
  const totalPages = Math.max(1, Math.ceil(auditData.total / 10));

  return (
    <section className="fbus-card rounded-2xl p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Nhật ký thao tác hệ thống ({auditData.total})
            </h2>
            <p className="text-xs text-slate-500">
              Lưu vết mọi thay đổi lịch chuyến, duyệt khiếu nại và cập nhật cấu hình.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {["", "trip", "appeal", "user", "config"].map((ent) => (
            <button
              key={ent || "all"}
              type="button"
              onClick={() => onEntityChange(ent)}
              className={`h-8 cursor-pointer rounded-lg px-3 text-xs font-semibold transition ${
                auditEntity === ent
                  ? "bg-white font-bold text-[#EA580C] shadow-2xs"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              {ENTITY_LABELS[ent] ?? ent}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {auditData.items.map((log) => (
          <div
            key={log.id}
            className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs transition hover:border-slate-300"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-orange-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#EA580C]">
                  {log.action}
                </span>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  {ENTITY_LABELS[log.entityType] ?? log.entityType}
                </span>
                <strong className="text-[#0F172A]">{log.actorEmail}</strong>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {formatDateTimeVN(log.createdAt)}
              </span>
            </div>
            {log.reason && (
              <p className="mt-1.5 text-slate-600">
                <strong className="text-slate-500">Ghi chú:</strong> {log.reason}
              </p>
            )}
          </div>
        ))}
        {auditData.items.length === 0 && (
          <p className="py-8 text-center text-xs text-slate-500">Chưa có nhật ký nào.</p>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>
          Trang <strong className="text-[#0F172A]">{auditPage + 1}</strong> / {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={auditPage === 0}
            onClick={() => onPageChange(Math.max(0, auditPage - 1))}
            className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Trước
          </button>
          <button
            type="button"
            disabled={(auditPage + 1) * 10 >= auditData.total}
            onClick={() => onPageChange(auditPage + 1)}
            className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      </div>
    </section>
  );
}
