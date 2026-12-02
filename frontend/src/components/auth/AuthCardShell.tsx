"use client";

import Link from "next/link";
import { Bus } from "lucide-react";

export function AuthCardShell({
  title,
  subtitle,
  stepBadge,
  maxWidthClass = "max-w-[420px]",
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  stepBadge?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-x-hidden bg-[#0F172A] px-4 py-10 sm:px-6">
      {/* Full-bleed F-BUS Hero Background (matches Stitch Centered Clean Card) */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <img
          src="/images/fbus-hero.jpg"
          alt=""
          aria-hidden="true"
          className="h-full w-full scale-105 object-cover object-center opacity-90 brightness-105 contrast-[1.05]"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/75 via-[#0F172A]/35 to-[#0F172A]/25"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: "radial-gradient(#FFFFFF 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
          aria-hidden="true"
        />
      </div>

      {/* Centered Clean White Card */}
      <section
        className={`relative z-10 flex w-full ${maxWidthClass} flex-col rounded-2xl border border-white/20 bg-white p-7 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] sm:p-9`}
      >
        {stepBadge ? (
          <>
            <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-5">
              <Link
                href="/login"
                className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F37021] text-white shadow-sm shadow-[#F37021]/30">
                  <Bus className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-lg font-extrabold tracking-tight text-[#0F172A]">
                    F–BUS
                  </span>
                  <span className="rounded border border-orange-200/60 bg-orange-50 px-1.5 py-0.5 font-[family-name:var(--font-ui)] text-[10px] font-bold tracking-wider text-[#F37021] uppercase">
                    FPTU
                  </span>
                </div>
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-[family-name:var(--font-ui)] text-xs font-semibold text-slate-600">
                <span className="h-2 w-2 rounded-full bg-[#F37021]" aria-hidden="true" />
                <span>{stepBadge}</span>
              </span>
            </div>

            <div className="mb-6 text-center">
              <h1 className="font-display text-[22px] font-bold tracking-tight text-[#0F172A]">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-500">
                  {subtitle}
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="mb-6 flex flex-col items-center text-center">
            <Link
              href="/login"
              aria-label="F-BUS FPTU"
              className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#F37021] text-white shadow-md shadow-[#F37021]/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021]"
            >
              <Bus className="h-6 w-6" aria-hidden="true" />
            </Link>
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xl font-extrabold tracking-tight text-[#0F172A]">
                F–BUS
              </span>
              <span className="rounded border border-orange-200/60 bg-orange-50 px-1.5 py-0.5 font-[family-name:var(--font-ui)] text-[10px] font-bold tracking-wider text-[#F37021] uppercase">
                FPTU
              </span>
            </div>
            <h1 className="mt-2 font-display text-[22px] font-bold tracking-tight text-[#0F172A]">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-1 text-[13px] text-slate-500">{subtitle}</p>
            )}
          </div>
        )}

        {children}

        {footer && (
          <div className="mt-6 border-t border-slate-100 pt-4 text-center text-[12px] text-slate-500">
            {footer}
          </div>
        )}
      </section>

      <p className="relative z-10 mt-6 text-center text-[11px] font-medium text-white/90 drop-shadow-md">
        © 2026 Đại học FPT TP.HCM · Cổng xe buýt nội bộ F-BUS
      </p>
    </main>
  );
}
