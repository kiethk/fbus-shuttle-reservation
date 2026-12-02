"use client";

import type { FormEvent } from "react";
import { Sliders } from "lucide-react";
import { ADMIN_CONFIG_LABELS, type SystemConfigMap } from "@/types/admin";

interface AdminConfigsTabProps {
  configs: SystemConfigMap;
  serverConfigKeys: string[] | null;
  t14Fallback: boolean;
  submitting: boolean;
  onConfigChange: (key: string, value: string) => void;
  onSubmit: (e: FormEvent) => void;
}

export function AdminConfigsTab({
  configs,
  serverConfigKeys,
  t14Fallback,
  submitting,
  onConfigChange,
  onSubmit,
}: AdminConfigsTabProps) {
  return (
    <section className="liquid-glass rounded-2xl border border-white/85 p-6">
      <div className="mb-4 flex items-center justify-between border-b border-slate-200/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-600">
            <Sliders className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Cấu hình tham số hệ thống (system_configs)
            </h2>
            <p className="text-xs text-slate-500">
              {t14Fallback
                ? "Chế độ demo cục bộ (chờ BE T-14 `/api/admin/configs`)."
                : "Thay đổi áp dụng ngay cho các giao dịch mới."}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {ADMIN_CONFIG_LABELS.filter(
            (item) => !serverConfigKeys || serverConfigKeys.includes(item.key),
          ).map((item) => (
            <label
              key={item.key}
              className="block rounded-xl border border-white/85 bg-white/70 p-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">{item.label}</span>
                <span className="text-[10px] font-semibold text-slate-500">{item.unit}</span>
              </div>
              <input
                type="text"
                required
                value={configs[item.key] ?? ""}
                onChange={(e) => onConfigChange(item.key, e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:border-[#F37021] focus:outline-none"
              />
            </label>
          ))}
          {(serverConfigKeys ?? [])
            .filter((k) => !ADMIN_CONFIG_LABELS.some((c) => c.key === k))
            .map((extraKey) => (
              <label
                key={extraKey}
                className="block rounded-xl border border-white/85 bg-white/70 p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-slate-900">{extraKey}</span>
                  <span className="text-[10px] font-semibold text-slate-500">tham số</span>
                </div>
                <input
                  type="text"
                  required
                  value={configs[extraKey] ?? ""}
                  onChange={(e) => onConfigChange(extraKey, e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:border-[#F37021] focus:outline-none"
                />
              </label>
            ))}
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="liquid-glass-orange liquid-shine rounded-xl px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
          >
            {submitting ? "Đang lưu..." : "Lưu cấu hình hệ thống"}
          </button>
        </div>
      </form>
    </section>
  );
}
