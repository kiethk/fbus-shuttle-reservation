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

export function AdminAuditLogsTab({
  auditData,
  auditEntity,
  auditPage,
  onEntityChange,
  onPageChange,
}: AdminAuditLogsTabProps) {
  return (
    <section className="liquid-glass rounded-2xl border border-white/85 p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
            <History className="h-4 w-4" />
          </div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Nhật ký Audit Log ({auditData.total})
          </h2>
        </div>
        <div className="flex gap-1 rounded-xl border border-slate-200/60 bg-slate-100/80 p-1">
          {["", "trip", "appeal", "user", "config"].map((ent) => (
            <button
              key={ent || "all"}
              type="button"
              onClick={() => onEntityChange(ent)}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                auditEntity === ent
                  ? "bg-white text-[#F37021] shadow-xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {ent || "Tất cả"}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        {auditData.items.map((log) => (
          <div
            key={log.id}
            className="rounded-xl border border-white/85 bg-white/65 p-3.5 text-xs transition hover:bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-orange-100 px-2 py-0.5 font-mono text-[10px] font-bold text-[#F37021]">
                  {log.action}
                </span>
                <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                  {log.entityType}
                </span>
                <strong className="text-slate-900">{log.actorEmail}</strong>
              </div>
              <span className="text-[11px] text-slate-500">
                {formatDateTimeVN(log.createdAt)}
              </span>
            </div>
            {log.reason && (
              <p className="mt-1.5 text-slate-700">
                <strong>Lý do:</strong> {log.reason}
              </p>
            )}
          </div>
        ))}
        {auditData.items.length === 0 && (
          <p className="py-6 text-center text-xs text-slate-500">Chưa có nhật ký nào.</p>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
        <span>Trang {auditPage + 1}</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={auditPage === 0}
            onClick={() => onPageChange(Math.max(0, auditPage - 1))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold disabled:opacity-40"
          >
            Trước
          </button>
          <button
            type="button"
            disabled={(auditPage + 1) * 10 >= auditData.total}
            onClick={() => onPageChange(auditPage + 1)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold disabled:opacity-40"
          >
            Sau
          </button>
        </div>
      </div>
    </section>
  );
}
