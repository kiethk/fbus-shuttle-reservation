"use client";

import type { FormEvent } from "react";
import { Sliders } from "lucide-react";
import { ADMIN_CONFIG_LABELS, type SystemConfigMap } from "@/types/admin";

interface AdminConfigsTabProps {
  configs: SystemConfigMap;
  serverConfigKeys: string[] | null;
  submitting: boolean;
  onConfigChange: (key: string, value: string) => void;
  onSubmit: (e: FormEvent) => void;
}

export function AdminConfigsTab({
  configs,
  serverConfigKeys,
  submitting,
  onConfigChange,
  onSubmit,
}: AdminConfigsTabProps) {
  return (
    <section className="fbus-card rounded-2xl p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
          <Sliders className="h-4 w-4" />
        </div>
        <div>
          <h2 className="font-display text-base font-bold text-[#0F172A]">
            Cấu hình tham số vận hành
          </h2>
          <p className="text-xs text-slate-500">
            Điều chỉnh giá vé, thời gian điểm danh và quy tắc hủy chuyến. Thay đổi áp dụng ngay sau khi lưu.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ADMIN_CONFIG_LABELS.filter(
            (item) => !serverConfigKeys || serverConfigKeys.includes(item.key),
          ).map((item) => (
            <label
              key={item.key}
              className="block rounded-xl border border-slate-200 bg-white p-3.5 transition focus-within:border-[#2563EB]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F172A]">{item.label}</span>
                <span className="shrink-0 text-[11px] font-semibold text-slate-400">
                  {item.unit}
                </span>
              </div>
              <input
                type="text"
                required
                value={configs[item.key] ?? ""}
                onChange={(e) => onConfigChange(item.key, e.target.value)}
                className="mt-2 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs font-bold text-[#0F172A] outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
          ))}
          {(serverConfigKeys ?? [])
            .filter((k) => !ADMIN_CONFIG_LABELS.some((c) => c.key === k))
            .map((extraKey) => (
              <label
                key={extraKey}
                className="block rounded-xl border border-slate-200 bg-white p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#0F172A]">{extraKey}</span>
                  <span className="text-[11px] font-semibold text-slate-400">tham số</span>
                </div>
                <input
                  type="text"
                  required
                  value={configs[extraKey] ?? ""}
                  onChange={(e) => onConfigChange(extraKey, e.target.value)}
                  className="mt-2 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs font-bold text-[#0F172A] outline-none focus:border-[#2563EB] focus:bg-white"
                />
              </label>
            ))}
        </div>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={submitting}
            className="h-10 cursor-pointer rounded-xl bg-[#EA580C] px-5 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-50"
          >
            {submitting ? "Đang lưu..." : "Lưu cấu hình"}
          </button>
        </div>
      </form>
    </section>
  );
}
