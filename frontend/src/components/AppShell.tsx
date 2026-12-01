"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bus,
  ChevronLeft,
  ClipboardList,
  Compass,
  CreditCard,
  LogOut,
  ShieldCheck,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import {
  apiFetch,
  AuthUser,
  CachedPassInfo,
  logoutAndRedirect,
  sessionCache,
} from "@/lib/api";
import { formatDateVN } from "@/lib/format";
import { NotificationBell } from "./NotificationBell";

interface PassMeSummary {
  hasPass: boolean;
  daysLeft: number;
}

interface NavItem {
  href: string;
  label: string;
  mobileLabel: string;
  icon: LucideIcon;
}

function getNavItems(role: AuthUser["role"]): NavItem[] {
  if (role === "COORDINATOR") {
    return [
      {
        href: "/coordinator",
        label: "Quản lý chuyến",
        mobileLabel: "Chuyến xe",
        icon: ClipboardList,
      },
    ];
  }
  if (role === "ADMIN") {
    return [
      {
        href: "/admin",
        label: "Quản trị hệ thống",
        mobileLabel: "Quản trị",
        icon: ShieldCheck,
      },
    ];
  }
  return [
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
      label: "Thẻ tháng PayOS",
      mobileLabel: "Thẻ tháng",
      icon: CreditCard,
    },
  ];
}

export function AppShell({
  user,
  title,
  breadcrumb,
  children,
}: {
  user: AuthUser;
  title: string;
  breadcrumb?: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(
    () => sessionCache.sidebarCollapsed,
  );
  const [loggingOut, setLoggingOut] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser>(user);
  const [passInfo, setPassInfo] = useState<PassMeSummary | null>(
    () => sessionCache.pass,
  );

  useEffect(() => {
    setCurrentUser(user);
  }, [user]);

  const navItems = getNavItems(currentUser.role);
  const isLocked = Boolean(
    currentUser.lockedUntil && new Date(currentUser.lockedUntil) > new Date(),
  );

  useEffect(() => {
    if (currentUser.role !== "STUDENT") return;
    const loadPass = () => {
      apiFetch<CachedPassInfo>("/api/passes/me")
        .then((res) => {
          sessionCache.pass = res;
          setPassInfo({ hasPass: res.hasPass, daysLeft: res.daysLeft });
        })
        .catch(() => {
          // Silent fallback if backend pass endpoint is unavailable
        });
    };
    const loadUser = () => {
      apiFetch<AuthUser>("/api/auth/me")
        .then((u) => {
          sessionCache.user = u;
          setCurrentUser(u);
        })
        .catch(() => {
          // Keep existing user snapshot on transient failure
        });
    };
    loadPass();
    window.addEventListener("fbus:pass-updated", loadPass);
    window.addEventListener("fbus:user-updated", loadUser);
    return () => {
      window.removeEventListener("fbus:pass-updated", loadPass);
      window.removeEventListener("fbus:user-updated", loadUser);
    };
  }, [currentUser.role]);

  async function handleLogout() {
    setLoggingOut(true);
    await logoutAndRedirect(router.replace);
  }

  return (
    <div className="fbus-ambient-bg relative flex min-h-screen overflow-x-clip text-slate-900">
      {/* Ambient Liquid Light Background Blobs (matching Stitch) */}
      <div
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-[18%] -left-[10%] h-[50rem] w-[50rem] rounded-full bg-gradient-to-tr from-orange-200/40 via-amber-100/30 to-transparent blur-[110px]" />
        <div className="absolute top-[25%] -right-[15%] h-[45rem] w-[45rem] rounded-full bg-gradient-to-br from-blue-200/35 via-teal-100/30 to-transparent blur-[120px]" />
        <div className="absolute -bottom-[20%] left-[20%] h-[40rem] w-[55rem] rounded-full bg-gradient-to-t from-orange-100/30 via-indigo-100/20 to-transparent blur-[130px]" />
      </div>

      {/* ================= DESKTOP LIQUID GLASS COLLAPSIBLE SIDEBAR ================= */}
      <aside
        className={`liquid-glass-sidebar sticky top-0 z-30 hidden h-dvh shrink-0 flex-col justify-between transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:flex ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        {/* Edge Collapse / Expand Toggle */}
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
          aria-label={collapsed ? "Mở rộng Sidebar" : "Thu gọn Sidebar"}
          title={collapsed ? "Mở rộng Sidebar" : "Thu gọn Sidebar"}
          className="absolute top-[18px] -right-3.5 z-40 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-500 shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 hover:border-[#F37021]/40 hover:text-[#F37021] active:scale-95 motion-reduce:transition-none"
        >
          <ChevronLeft
            className={`h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              collapsed ? "rotate-180" : "rotate-0"
            }`}
            aria-hidden="true"
          />
        </button>

        <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
          {/* Brand Header */}
          <div className="flex h-16 shrink-0 items-center border-b border-black/5 px-[18px]">
            <Link
              href={navItems[0]?.href ?? "/trips"}
              className="flex min-w-0 items-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021]"
            >
              <div className="liquid-glass-orange flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white">
                <Bus className="h-5 w-5" aria-hidden="true" />
              </div>
              <div
                aria-hidden={collapsed}
                className={`flex flex-col overflow-hidden whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  collapsed
                    ? "ml-0 max-w-0 -translate-x-2 opacity-0"
                    : "ml-3 max-w-[160px] translate-x-0 opacity-100"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-[17px] leading-none font-bold tracking-tight text-slate-900">
                    F-BUS
                  </span>
                  <span
                    className="h-1 w-1 rounded-full bg-[#F37021]"
                    aria-hidden="true"
                  />
                  <span className="text-[10px] font-bold tracking-wide text-[#F37021] uppercase">
                    FPTU
                  </span>
                </div>
                <span className="mt-0.5 text-[9px] font-semibold tracking-wider text-slate-500 uppercase">
                  CAMPUS TRANSIT
                </span>
              </div>
            </Link>
          </div>

          {/* Navigation Links */}
          <div className="p-3">
            <p
              aria-hidden={collapsed}
              className={`overflow-hidden whitespace-nowrap text-[10px] font-bold tracking-widest text-slate-400 uppercase transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                collapsed
                  ? "max-h-0 px-2 py-0 opacity-0"
                  : "max-h-8 px-2 pt-2 pb-2 opacity-100"
              }`}
            >
              Điều hướng
            </p>
            <nav aria-label="Điều hướng chính">
              <ul className="space-y-1.5">
                {navItems.map((item) => {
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
                        className={`flex items-center rounded-xl px-[17px] py-2.5 text-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] ${
                          active
                            ? "bg-orange-50/95 font-semibold text-[#F37021] shadow-xs ring-1 ring-[#F37021]/20"
                            : "font-medium text-slate-600 hover:bg-white/75 hover:text-slate-900"
                        }`}
                      >
                        <Icon
                          className={`h-4.5 w-4.5 shrink-0 transition-colors duration-200 ${
                            active ? "text-[#F37021]" : "text-slate-500"
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          className={`flex min-w-0 items-center justify-between gap-2 overflow-hidden whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                            collapsed
                              ? "ml-0 max-w-0 -translate-x-2 opacity-0"
                              : "ml-3 max-w-[170px] flex-1 translate-x-0 opacity-100"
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

            {/* Account & Status Section (matching Stitch) */}
            {currentUser.role === "STUDENT" && (
              <div
                aria-hidden={collapsed}
                className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  collapsed
                    ? "pointer-events-none mt-0 grid-rows-[0fr] opacity-0"
                    : "mt-6 grid-rows-[1fr] opacity-100"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="w-[232px] space-y-2">
                    <p className="px-2 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                      Tài khoản &amp; Trạng thái
                    </p>

                    <div className="divide-y divide-slate-200/60 overflow-hidden rounded-2xl border border-slate-200/75 bg-white/70">
                      <Link
                        href="/pass"
                        tabIndex={collapsed ? -1 : 0}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs transition-colors hover:bg-white"
                      >
                        <span className="flex items-center gap-2 font-semibold text-slate-700">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              passInfo?.hasPass ? "bg-emerald-500" : "bg-amber-400"
                            }`}
                            aria-hidden="true"
                          />
                          <span>Thẻ tháng SV</span>
                        </span>
                        <span
                          className={`font-semibold ${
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
                        href="/trips"
                        tabIndex={collapsed ? -1 : 0}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs transition-colors hover:bg-white"
                      >
                        <span className="flex items-center gap-2 font-semibold text-slate-700">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              isLocked
                                ? "bg-rose-500"
                                : currentUser.strikeCount > 0
                                  ? "bg-amber-400"
                                  : "bg-slate-300"
                            }`}
                            aria-hidden="true"
                          />
                          <span>Strike</span>
                        </span>
                        <span
                          className={`font-mono font-bold ${
                            isLocked
                              ? "text-rose-600"
                              : currentUser.strikeCount > 0
                                ? "text-amber-600"
                                : "text-slate-700"
                          }`}
                        >
                          {isLocked ? `${currentUser.strikeCount}/3 · Khóa` : `${currentUser.strikeCount}/3`}
                        </span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Bottom: Notification Bell + User Profile */}
        <div className="space-y-2 border-t border-black/5 p-3">
          <NotificationBell variant="sidebar" collapsed={collapsed} />

          <div className="border-t border-black/5 pt-2">
            <div className="flex items-center rounded-xl px-2 py-1.5">
              <span className="liquid-glass-orange flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
                {currentUser.fullName
                  .split(" ")
                  .slice(-1)[0]
                  ?.slice(0, 2)
                  .toUpperCase() || "SV"}
              </span>

              <div
                aria-hidden={collapsed}
                className={`flex min-w-0 items-center justify-between gap-2 overflow-hidden whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  collapsed
                    ? "pointer-events-none ml-0 max-w-0 -translate-x-2 opacity-0"
                    : "ml-2.5 max-w-[180px] flex-1 translate-x-0 opacity-100"
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-900">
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
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* ================= MAIN CONTENT AREA ================= */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar (matching Stitch 05) */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-black/5 bg-white/80 px-4 py-3 backdrop-blur-xl md:hidden">
          <Link
            href={navItems[0]?.href ?? "/trips"}
            className="flex items-center gap-2.5"
          >
            <span className="liquid-glass-orange flex h-9 w-9 items-center justify-center rounded-xl text-white">
              <Bus className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-display text-base leading-none font-bold text-slate-900">
                  F-BUS
                </span>
                <span className="rounded-md bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-[#F37021]">
                  FPTU
                </span>
              </div>
              <p className="text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                Shuttle Express
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <NotificationBell variant="icon" />
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              aria-label="Đăng xuất"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white/85 text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Desktop Breadcrumb Header (matching Stitch 02/03/04) */}
        <header className="hidden border-b border-black/5 bg-white/40 px-4 py-4 backdrop-blur-md sm:px-6 md:block lg:px-8">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-slate-500">
                F-BUS Transit <span className="mx-1 text-slate-400">&gt;</span>{" "}
                <span className="font-semibold text-[#F37021]">
                  {breadcrumb || title}
                </span>
              </p>
              <h1 className="mt-0.5 font-display text-lg font-bold text-[#0F172A]">
                {title}
              </h1>
            </div>

            <div className="liquid-glass inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-700">
              <span
                className="h-2 w-2 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              <span className="font-semibold text-slate-900">
                Hệ thống Trực tuyến
              </span>
              <span className="text-slate-300">|</span>
              <span className="font-mono text-slate-600">
                {formatDateVN(new Date())}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 md:pb-8">
          {children}
        </main>

        {/* Desktop Footer */}
        <footer className="hidden border-t border-black/5 px-4 py-4 text-xs text-slate-500 sm:px-6 md:block lg:px-8">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
            <span>
              © 2026 FPT University HCMC · Tuyến xe buýt nội khu F-BUS
            </span>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Tab Bar (matching Stitch 05) */}
      {currentUser.role === "STUDENT" && (
        <nav
          aria-label="Điều hướng di động"
          className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200/80 bg-white/92 px-2 py-1.5 backdrop-blur-xl md:hidden"
        >
          <ul className="grid grid-cols-3 gap-1">
            {navItems.map((item) => {
              const active =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition ${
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
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                    <span>{item.mobileLabel}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
