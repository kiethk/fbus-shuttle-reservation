"use client";

import Link from "next/link";
import { Bus, Clock, MapPin, ShieldCheck } from "lucide-react";

export function AuthCardShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="grid min-h-[100dvh] w-full bg-[#F8FAFC] lg:grid-cols-12">
      {/* Left Hero Panel (Desktop) */}
      <section className="relative hidden overflow-hidden bg-[#0F172A] text-white lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:p-12 xl:col-span-7 xl:p-16">
        <img
          src="/images/fbus-hero.jpg"
          alt="Xe buýt F-BUS FPT University"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/65 to-[#0F172A]/45"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <Link
            href="/login"
            className="flex items-center gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021]"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F37021] text-white shadow-sm">
              <Bus className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-2xl font-extrabold tracking-tight text-white">
                  F-BUS
                </span>
                <span className="rounded-md bg-[#F37021] px-2 py-0.5 font-[family-name:var(--font-ui)] text-[10px] font-bold tracking-wider text-white uppercase">
                  FPTU
                </span>
              </div>
              <p className="font-[family-name:var(--font-ui)] text-[11px] font-semibold tracking-wider text-slate-300 uppercase">
                Shuttle Reservation Portal
              </p>
            </div>
          </Link>
        </div>

        <div className="relative z-10 max-w-xl space-y-5 py-10">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 font-[family-name:var(--font-ui)] text-xs font-semibold text-white">
            <span className="h-2 w-2 rounded-full bg-[#F37021]" aria-hidden="true" />
            Tuyến xe buýt sinh viên FPT University HCMC
          </span>

          <h1 className="font-display text-4xl leading-[1.1] font-extrabold tracking-tight text-white xl:text-5xl">
            Đặt chỗ trước,
            <br />
            quét mã lên xe tức thì.
          </h1>

          <p className="max-w-lg text-sm leading-relaxed text-slate-200 xl:text-base">
            Kết nối KTX ĐHQG, các điểm đón Thủ Đức và khuôn viên FPTU HCMC. Giữ ghế trực tuyến,
            tự động đôn hàng chờ FIFO và thanh toán nhanh qua PayOS VietQR.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-6 border-t border-white/15 pt-5 text-xs text-slate-200">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#F37021]" aria-hidden="true" />
            <span>Xác thực 1 MSSV · 1 Email</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#F37021]" aria-hidden="true" />
            <span>Hủy miễn phạt trước T-30p</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#F37021]" aria-hidden="true" />
            <span>KTX &amp; Thủ Đức ↔ FPTU Campus</span>
          </div>
        </div>
      </section>

      {/* Right Form Column */}
      <section className="flex min-h-[100dvh] flex-col justify-center px-5 py-8 sm:px-10 lg:col-span-6 lg:px-12 xl:col-span-5 xl:px-16">
        <div className="mx-auto w-full max-w-md">
          {/* Mobile Brand Header */}
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F37021] text-white">
              <Bus className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-lg font-extrabold text-[#0F172A]">
                  F-BUS
                </span>
                <span className="rounded bg-orange-50 px-1.5 py-0.5 font-[family-name:var(--font-ui)] text-[10px] font-bold text-[#F37021] uppercase">
                  FPTU
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-500">
                Hệ thống đặt chỗ xe buýt sinh viên
              </p>
            </div>
          </div>

          <div className="fbus-card-elevated rounded-3xl p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
                {title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            </div>

            {children}

            {footer && (
              <div className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-600">
                {footer}
              </div>
            )}
          </div>

          <p className="mt-6 text-center text-xs text-slate-400">
            © 2026 FPT University HCMC · F-BUS Shuttle Reservation
          </p>
        </div>
      </section>
    </main>
  );
}
