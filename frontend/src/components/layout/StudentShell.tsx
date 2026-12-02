"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bus,
  ChevronLeft,
  Compass,
  CreditCard,
  LogOut,
  ShieldAlert,
  Ticket,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import {
  apiFetch,
  AuthUser,
  CachedPassInfo,
  logoutAndRedirect,
  sessionCache,
} from "@/lib/api";
import { formatDateVN, formatVnd } from "@/lib/format";
import {
  getEffectiveStrikes,
  isUserLocked,
  type WalletMeResponse,
} from "@/types/student";

interface NavItem {
  href: string;
  label: string;
  mobileLabel: string;
  icon: LucideIcon;
}

const STUDENT_NAV: NavItem[] = [
  {
    href: "/trips",
    label: "Tra chuyến & Đặt chỗ",
    mobileLabel: "Tra chuyến",
    icon: Compass,
  },
  {
    href: "/my-tickets",
    label: "Vé của tôi",
    mobileLabel: "Vé của tôi",
    icon: Ticket,
  },
  {
    href: "/pass",
    label: "Thẻ F-BUS & Ví",
    mobileLabel: "Thẻ & Ví",
    icon: CreditCard,
  },
  {
    href: "/notifications",
    label: "Thông báo & Strike",
    mobileLabel: "Thông báo",
    icon: Bell,
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function StudentShell({
  user,
  title,
  breadcrumb,
  passInfo: passInfoProp,
  walletBalance: walletBalanceProp,
  children,
}: {
  user: AuthUser;
  title: string;
  breadcrumb?: string;
  passInfo?: CachedPassInfo | null;
  walletBalance?: number | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(
    () => sessionCache.sidebarCollapsed,
  );
  const [loggingOut, setLoggingOut] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser>(user);
  const [internalPass, setInternalPass] = useState<CachedPassInfo | null>(
    () => sessionCache.pass,
  );
  const [internalWallet, setInternalWallet] = useState<number | null>(
    () => sessionCache.walletBalance,
  );

  const managedPass = passInfoProp !== undefined;
  const managedWallet = walletBalanceProp !== undefined;
  const passInfo = managedPass ? passInfoProp : internalPass;
  const walletBalance = managedWallet ? walletBalanceProp : internalWallet;

  useEffect(() => {
    setCurrentUser(user);
  }, [user]);

  useEffect(() => {
    const loadPass = () => {
      if (managedPass) return;
      apiFetch<CachedPassInfo>("/api/passes/me")
        .then((res) => {
          sessionCache.pass = res;
          setInternalPass(res);
        })
        .catch(() => {
          // Keep previous snapshot on transient failure
        });
    };

    const loadWallet = () => {
      if (managedWallet) return;
      apiFetch<WalletMeResponse>("/api/wallet/me")
        .then((res) => {
          sessionCache.walletBalance = res.walletBalance;
          setInternalWallet(res.walletBalance);
        })
        .catch(() => {
          // Keep previous snapshot on transient failure
        });
    };

    const loadUser = () => {
      if (managedPass && managedWallet) return;
      apiFetch<AuthUser>("/api/auth/me")
        .then((u) => {
          sessionCache.user = u;
          setCurrentUser(u);
        })
        .catch(() => {
          // Keep previous snapshot on transient failure
        });
    };

    loadPass();
    loadWallet();
    window.addEventListener("fbus:pass-updated", loadPass);
    window.addEventListener("fbus:wallet-updated", loadWallet);
    window.addEventListener("fbus:user-updated", loadUser);
    return () => {
      window.removeEventListener("fbus:pass-updated", loadPass);
      window.removeEventListener("fbus:wallet-updated", loadWallet);
      window.removeEventListener("fbus:user-updated", loadUser);
    };
  }, [managedPass, managedWallet]);

  const locked = isUserLocked(currentUser);
  const effectiveStrikes = getEffectiveStrikes(currentUser);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    await logoutAndRedirect(router.replace);
  }

  return (
    <div className="flex min-h-[100dvh] overflow-x-clip bg-[#F8FAFC] text-[#0F172A]">
      {/* ================= DESKTOP SIDEBAR ================= */}
      <aside
        className={`sticky top-0 z-30 hidden h-[100dvh] shrink-0 flex-col justify-between border-r border-slate-200 bg-white transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:flex ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        {/* Collapse Toggle */}
        <button
          type="button"
          onClick={() =>
            setCollapsed((prev) => {
              const next = !prev;
              sessionCache.sidebarCollapsed = next;
              return next;
            })
          }
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
          title={collapsed ? "Mở rộng" : "Thu gọn"}
          className="absolute top-[18px] -right-3.5 z-40 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs transition hover:border-[#F37021] hover:text-[#F37021] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021]"
        >
          <ChevronLeft
            className={`h-4 w-4 transition-transform duration-300 ${
              collapsed ? "rotate-180" : "rotate-0"
            }`}
            aria-hidden="true"
          />
        </button>

        <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
          {/* Brand Header */}
          <div className="flex h-16 shrink-0 items-center border-b border-slate-100 px-[18px]">
            <Link
              href="/trips"
              className="flex min-w-0 items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F37021] text-white shadow-xs">
                <Bus className="h-5 w-5" aria-hidden="true" />
              </span>
              <div
                aria-hidden={collapsed}
                className={`flex flex-col overflow-hidden whitespace-nowrap transition-all duration-300 ${
                  collapsed
                    ? "ml-0 max-w-0 opacity-0"
                    : "ml-3 max-w-[160px] opacity-100"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[17px] leading-none font-bold tracking-tight text-[#0F172A]">
                    F-BUS
                  </span>
                  <span className="h-1 w-1 rounded-full bg-[#F37021]" aria-hidden="true" />
                  <span className="font-[family-name:var(--font-ui)] text-[10px] font-bold tracking-wider text-[#F37021] uppercase">
                    FPTU
                  </span>
                </div>
                <span className="mt-0.5 font-[family-name:var(--font-ui)] text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Student Shuttle
                </span>
              </div>
            </Link>
          </div>

          {/* Primary Nav */}
          <div className="p-3">
            <p
              aria-hidden={collapsed}
              className={`overflow-hidden font-[family-name:var(--font-ui)] text-[10px] font-bold tracking-widest text-slate-400 uppercase whitespace-nowrap transition-all duration-300 ${
                collapsed
                  ? "max-h-0 px-2 py-0 opacity-0"
                  : "max-h-8 px-2 pt-2 pb-2 opacity-100"
              }`}
            >
              Điều hướng
            </p>
            <nav aria-label="Điều hướng chính">
              <ul className="space-y-1">
                {STUDENT_NAV.map((item) => {
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        className={`flex min-h-11 items-center rounded-xl px-[16px] py-2 font-[family-name:var(--font-ui)] text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] ${
                          active
                            ? "bg-orange-50 font-semibold text-[#F37021] ring-1 ring-[#F37021]/20"
                            : "font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]"
                        }`}
                      >
                        <Icon
                          className={`h-[18px] w-[18px] shrink-0 ${
                            active ? "text-[#F37021]" : "text-slate-400"
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          className={`flex min-w-0 items-center justify-between gap-2 overflow-hidden whitespace-nowrap transition-all duration-300 ${
                            collapsed
                              ? "ml-0 max-w-0 opacity-0"
                              : "ml-3 max-w-[175px] flex-1 opacity-100"
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          {active && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F37021]"
                              aria-hidden="true"
                            />
                          )}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            {/* Student Status Block */}
            <div
              aria-hidden={collapsed}
              className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ${
                collapsed
                  ? "pointer-events-none mt-0 grid-rows-[0fr] opacity-0"
                  : "mt-6 grid-rows-[1fr] opacity-100"
              }`}
            >
              <div className="overflow-hidden">
                <div className="w-[232px] space-y-2">
                  <p className="px-2 font-[family-name:var(--font-ui)] text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                    Tài khoản &amp; Trạng thái
                  </p>
                  <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60">
                    <Link
                      href="/pass"
                      tabIndex={collapsed ? -1 : 0}
                      className="flex min-h-11 items-center justify-between gap-2 px-3.5 py-2 text-xs transition-colors hover:bg-white"
                    >
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            passInfo?.hasPass ? "bg-emerald-500" : "bg-amber-400"
                          }`}
                          aria-hidden="true"
                        />
                        <span>Thẻ F-BUS</span>
                      </span>
                      <span
                        className={`font-[family-name:var(--font-ui)] font-semibold ${
                          passInfo
                            ? passInfo.hasPass
                              ? "text-emerald-700"
                              : "text-[#F37021]"
                            : "text-slate-400"
                        }`}
                      >
                        {passInfo
                          ? passInfo.hasPass
                            ? `Còn ${passInfo.daysLeft} ngày`
                            : "Mua ngay"
                          : "..."}
                      </span>
                    </Link>

                    <Link
                      href="/pass"
                      tabIndex={collapsed ? -1 : 0}
                      className="flex min-h-11 items-center justify-between gap-2 px-3.5 py-2 text-xs transition-colors hover:bg-white"
                    >
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <Wallet className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>Ví F-BUS</span>
                      </span>
                      <span className="font-mono font-bold text-[#0F172A]">
                        {walletBalance !== null ? formatVnd(walletBalance) : "..."}
                      </span>
                    </Link>

                    <Link
                      href="/notifications#appeals"
                      tabIndex={collapsed ? -1 : 0}
                      className="flex min-h-11 items-center justify-between gap-2 px-3.5 py-2 text-xs transition-colors hover:bg-white"
                    >
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            locked
                              ? "bg-rose-500"
                              : effectiveStrikes > 0
                                ? "bg-amber-400"
                                : "bg-slate-300"
                          }`}
                          aria-hidden="true"
                        />
                        <span>Strike</span>
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          locked
                            ? "text-rose-600"
                            : effectiveStrikes > 0
                              ? "text-amber-700"
                              : "text-slate-700"
                        }`}
                      >
                        {locked ? `${effectiveStrikes}/3 · Khóa` : `${effectiveStrikes}/3`}
                      </span>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom: Notification Bell + Profile */}
        <div className="space-y-2 border-t border-slate-100 p-3">
          <NotificationBell
            variant="sidebar"
            collapsed={collapsed}
            inboxHref="/notifications"
          />

          <div className="border-t border-slate-100 pt-2">
            <div className="flex items-center rounded-xl px-2 py-1.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F172A] font-display text-xs font-bold text-white">
                {getInitials(currentUser.fullName)}
              </span>

              <div
                aria-hidden={collapsed}
                className={`flex min-w-0 items-center justify-between gap-2 overflow-hidden whitespace-nowrap transition-all duration-300 ${
                  collapsed
                    ? "pointer-events-none ml-0 max-w-0 opacity-0"
                    : "ml-2.5 max-w-[180px] flex-1 opacity-100"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#0F172A]">
                    {currentUser.fullName}
                  </p>
                  <p className="truncate font-mono text-[11px] text-slate-500">
                    {currentUser.studentId || currentUser.email}
                  </p>
                </div>

                <button
                  type="button"
                  tabIndex={collapsed ? -1 : 0}
                  disabled={loggingOut}
                  onClick={handleLogout}
                  aria-label="Đăng xuất"
                  title="Đăng xuất"
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* ================= MAIN COLUMN ================= */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:hidden">
          <Link href="/trips" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F37021] text-white">
              <Bus className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-base leading-none font-bold text-[#0F172A]">
                  F-BUS
                </span>
                <span className="rounded bg-orange-50 px-1.5 py-0.5 font-[family-name:var(--font-ui)] text-[10px] font-bold text-[#F37021]">
                  FPTU
                </span>
              </div>
              <p className="font-mono text-[10px] font-semibold text-slate-500">
                {walletBalance !== null ? `Ví ${formatVnd(walletBalance)}` : currentUser.studentId || "Sinh viên"}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            {locked && (
              <Link
                href="/notifications#appeals"
                aria-label="Tài khoản đang bị khóa Strike"
                className="inline-flex h-11 items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-xs font-bold text-rose-700"
              >
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                <span className="font-mono">3/3</span>
              </Link>
            )}
            <NotificationBell variant="icon" inboxHref="/notifications" />
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              aria-label="Đăng xuất"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Desktop Header */}
        <header className="sticky top-0 z-20 hidden h-16 items-center border-b border-slate-200 bg-white/95 px-6 backdrop-blur-xs md:flex lg:px-8">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="font-[family-name:var(--font-ui)] text-xs font-medium text-slate-500">
                F-BUS Student <span className="mx-1 text-slate-300">/</span>{" "}
                <span className="font-semibold text-[#F37021]">
                  {breadcrumb || title}
                </span>
              </p>
              <h1 className="truncate font-display text-lg font-bold text-[#0F172A]">
                {title}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              <Link
                href="/pass"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] px-4 text-xs font-medium text-slate-700 transition hover:border-[#F37021]/40 hover:bg-orange-50/40"
              >
                <Wallet className="h-3.5 w-3.5 text-[#F37021]" aria-hidden="true" />
                <span className="text-slate-500">Ví:</span>
                <span className="font-mono font-bold text-[#0F172A]">
                  {walletBalance !== null ? formatVnd(walletBalance) : "..."}
                </span>
              </Link>

              <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 lg:inline-flex">
                <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                <span className="font-mono text-slate-700">{formatDateVN(new Date())}</span>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 md:pb-8 lg:px-8">
          {children}
        </main>

        <footer className="hidden border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500 md:block lg:px-8">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
            <span>© 2026 FPT University HCMC · Tuyến xe buýt sinh viên F-BUS</span>
            <span className="font-mono text-[11px] text-slate-400">
              {currentUser.studentId || currentUser.email}
            </span>
          </div>
        </footer>
      </div>

      {/* ================= MOBILE BOTTOM TAB BAR ================= */}
      <nav
        aria-label="Điều hướng di động"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white px-2 py-1.5 md:hidden"
      >
        <ul className="grid grid-cols-4 gap-1">
          {STUDENT_NAV.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 font-[family-name:var(--font-ui)] text-[11px] transition ${
                    active
                      ? "font-bold text-[#F37021]"
                      : "font-medium text-slate-500"
                  }`}
                >
                  {active && (
                    <span
                      className="absolute top-0 h-0.5 w-8 rounded-full bg-[#F37021]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                  <span>{item.mobileLabel}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
