"use client";

import { Calendar, CheckCircle2, Clock } from "lucide-react";
import type { AuthUser } from "@/lib/api";
import { formatDateVN } from "@/lib/format";
import type { PassMeResponse } from "@/types/student";

export function PassOverviewCard({
  user,
  passInfo,
}: {
  user: AuthUser;
  passInfo: PassMeResponse | null;
}) {
  const active = Boolean(passInfo?.hasPass);

  return (
    <section className="fbus-pass-card relative flex h-full flex-col justify-between overflow-hidden rounded-xl p-6 text-white shadow-lg sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#F37021]" aria-hidden="true" />
          <span className="font-[family-name:var(--font-ui)] text-xs font-bold tracking-widest text-white/90 uppercase">
            F-BUS Student Pass
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-[family-name:var(--font-ui)] text-[11px] font-bold tracking-wide uppercase ${
            active
              ? "border-emerald-400/35 bg-emerald-500/20 text-emerald-300"
              : "border-amber-400/35 bg-amber-500/20 text-amber-300"
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
          {active ? "Đang hiệu lực" : "Chưa kích hoạt"}
        </span>
      </div>

      <div className="mt-7 space-y-1">
        <p className="font-[family-name:var(--font-ui)] text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
          Chủ thẻ sinh viên
        </p>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="truncate font-display text-2xl font-extrabold tracking-tight text-white">
            {user.fullName}
          </h3>
          <span className="shrink-0 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 font-mono text-sm font-bold text-[#F37021]">
            {user.studentId || user.email}
          </span>
        </div>
      </div>

      <div className="mt-7 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
        <div className="flex items-start gap-2.5">
          {active ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          ) : (
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          )}
          <div>
            <p className="font-[family-name:var(--font-ui)] text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Thời hạn còn lại
            </p>
            <p
              className={`mt-0.5 font-mono text-lg font-bold ${
                active ? "text-emerald-400" : "text-slate-300"
              }`}
            >
              {active ? `${passInfo?.daysLeft ?? 0} ngày` : "0 ngày"}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 sm:justify-end sm:text-right">
          <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 sm:order-2" aria-hidden="true" />
          <div className="sm:order-1">
            <p className="font-[family-name:var(--font-ui)] text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              Hiệu lực kỳ hạn
            </p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-white/90">
              {active && passInfo?.validFrom && passInfo?.validUntil
                ? `${formatDateVN(passInfo.validFrom)} → ${formatDateVN(passInfo.validUntil)}`
                : "Chọn gói Tuần hoặc Tháng bên dưới"}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
