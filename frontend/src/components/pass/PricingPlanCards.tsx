"use client";

import { ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import { formatVnd } from "@/lib/format";
import type { PassPlan } from "@/types/student";

interface PlanConfig {
  id: PassPlan;
  name: string;
  badge?: string;
  price: number;
  durationLabel: string;
  description: string;
  recommended?: boolean;
  features: string[];
}

const PLANS: PlanConfig[] = [
  {
    id: "WEEKLY",
    name: "Thẻ Tuần F-BUS",
    price: 15000,
    durationLabel: "/ 7 ngày",
    description: "Linh hoạt cho tuần thi, tuần thực tập hoặc lịch học ít buổi.",
    features: [
      "Không giới hạn số lượt đặt xe trong 7 ngày hiệu lực",
      "Ưu tiên đặt chỗ sớm trước khung 48 giờ của vé lượt",
      "Tự động cộng dồn +7 ngày nếu thẻ hiện tại đang còn hạn",
      "Kích hoạt tức thì ngay sau khi quét PayOS VietQR",
    ],
  },
  {
    id: "MONTHLY",
    name: "Thẻ Tháng F-BUS",
    badge: "Tiết kiệm nhất",
    price: 50000,
    durationLabel: "/ 30 ngày",
    description: "Tối ưu cho sinh viên đi học thường xuyên tuyến KTX ↔ FPTU Campus.",
    recommended: true,
    features: [
      "Không giới hạn số lượt đặt xe trong 30 ngày hiệu lực",
      "Ưu tiên đặt chỗ sớm và tự động đôn hàng chờ FIFO không cần trả thêm",
      "Tự động cộng dồn +30 ngày khi gia hạn trước khi hết hạn",
      "Tiết kiệm hơn so với mua vé lượt 7.000₫ hoặc gia hạn theo tuần",
    ],
  },
];

export function PricingPlanCards({
  hasActivePass,
  loadingPlan,
  onSelectPlan,
}: {
  hasActivePass: boolean;
  loadingPlan: PassPlan | null;
  onSelectPlan: (plan: PassPlan) => void;
}) {
  return (
    <section className="space-y-4">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            {hasActivePass ? "Gia hạn gói thẻ F-BUS" : "Chọn gói thẻ phù hợp"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Thanh toán an toàn qua cổng PayOS VietQR · Không thu phí giao dịch
          </p>
        </div>
        <p className="font-mono text-xs text-slate-500">
          Hoặc đi lẻ từng chuyến với giá <strong className="text-[#0F172A]">7.000₫/lượt</strong>
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {PLANS.map((plan) => {
          const isLoading = loadingPlan === plan.id;
          const isAnyLoading = loadingPlan !== null;

          return (
            <article
              key={plan.id}
              className={`relative flex flex-col justify-between rounded-3xl bg-white p-6 sm:p-7 ${
                plan.recommended
                  ? "border-2 border-[#F37021] shadow-[0_12px_32px_-16px_rgba(243,112,33,0.3)]"
                  : "border border-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-[#0F172A]">
                      {plan.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {plan.description}
                    </p>
                  </div>
                  {plan.badge && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-orange-50 px-3 py-1 font-[family-name:var(--font-ui)] text-[11px] font-bold text-[#F37021] ring-1 ring-[#F37021]/20">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      {plan.badge}
                    </span>
                  )}
                </div>

                <div className="mt-6 flex items-baseline gap-1.5 border-b border-slate-100 pb-6">
                  <span className="font-mono text-4xl font-extrabold tracking-tight text-[#0F172A]">
                    {formatVnd(plan.price)}
                  </span>
                  <span className="text-sm font-medium text-slate-500">
                    {plan.durationLabel}
                  </span>
                </div>

                <ul className="mt-6 space-y-3">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                          plan.recommended
                            ? "bg-orange-50 text-[#F37021]"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="leading-snug">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isAnyLoading}
                onClick={() => onSelectPlan(plan.id)}
                className={`mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-5 font-[family-name:var(--font-ui)] text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] disabled:cursor-not-allowed disabled:opacity-60 ${
                  plan.recommended
                    ? "bg-[#F37021] text-white shadow-xs hover:bg-[#DC5F14]"
                    : "border border-slate-300 bg-white text-[#0F172A] hover:border-[#0F172A] hover:bg-slate-50"
                }`}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Đang tạo mã PayOS...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {hasActivePass
                        ? `Gia hạn ${plan.id === "WEEKLY" ? "+7 ngày" : "+30 ngày"}`
                        : `Chọn ${plan.name}`}
                    </span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
