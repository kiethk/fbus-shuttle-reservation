"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";
import { AuthUser, logoutAndRedirect, sessionCache } from "@/lib/api";
import { formatDateVN } from "@/lib/format";
import { NotificationBell } from "@/components/notifications/NotificationBell";

export interface OpsNavItem {
  key: string;
  label: string;
  icon: LucideIcon;
  href?: string;
  active?: boolean;
  badge?: number | string;
  section?: string;
  onClick?: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function OpsShell({
  user,
  roleLabel,
  navItems,
  statusWidget,
  breadcrumb,
  title,
  headerActions,
  defaultCollapsed = false,
  hideSidebarNotifications = false,
  onMobileNotificationsClick,
  mobileUnreadCount = 0,
  children,
}: {
  user: AuthUser;
  roleLabel: "CAMPUS TRANSIT" | "SYSTEM ADMIN";
  navItems: OpsNavItem[];
  statusWidget?: React.ReactNode;
  breadcrumb: string[];
  title: string;
  headerActions?: React.ReactNode;
  defaultCollapsed?: boolean;
  hideSidebarNotifications?: boolean;
  onMobileNotificationsClick?: () => void;
  mobileUnreadCount?: number;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(
    () => defaultCollapsed || sessionCache.sidebarCollapsed,
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    await logoutAndRedirect(router.replace);
  }

  const todayLabel = formatDateVN(new Date());
  const homeHref = user.role === "ADMIN" ? "/admin" : "/coordinator";

  function renderNavList(isMini: boolean, isMobileDrawer: boolean) {
    let lastSection: string | undefined;
    return navItems.map((item, idx) => {
      const Icon = item.icon;
      const showSection = !isMini && item.section && item.section !== lastSection;
      if (item.section) lastSection = item.section;

      const baseClasses = `flex min-h-11 w-full items-center rounded-xl py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] ${
        isMini ? "justify-center px-0" : "px-3.5"
      } ${
        item.active
          ? "bg-orange-50 font-semibold text-[#F37021] ring-1 ring-[#F37021]/20"
          : "font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]"
      }`;

      const inner = (
        <>
          <Icon
            className={`h-[18px] w-[18px] shrink-0 transition-colors ${
              item.active ? "text-[#F37021]" : "text-slate-400 group-hover:text-[#F37021]"
            }`}
            aria-hidden="true"
          />
          {!isMini && (
            <span className="ml-3 flex min-w-0 flex-1 items-center justify-between gap-2">
              <span className="truncate">{item.label}</span>
              {item.badge !== undefined && Number(item.badge) > 0 && (
                <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              )}
              {item.active && (item.badge === undefined || Number(item.badge) === 0) && (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F37021]" />
              )}
            </span>
          )}
        </>
      );

      const node =
        item.href && !item.onClick ? (
          <Link
            href={item.href}
            title={isMini ? item.label : undefined}
            onClick={() => isMobileDrawer && setMobileOpen(false)}
            className={`group ${baseClasses}`}
          >
            {inner}
          </Link>
        ) : (
          <button
            type="button"
            title={isMini ? item.label : undefined}
            onClick={() => {
              item.onClick?.();
              if (isMobileDrawer) setMobileOpen(false);
            }}
            className={`group cursor-pointer text-left ${baseClasses}`}
          >
            {inner}
          </button>
        );

      return (
        <div key={item.key}>
          {showSection && (
            <p
              className={`px-2 pb-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 ${
                idx === 0 ? "pt-1" : "pt-4"
              }`}
            >
              {item.section}
            </p>
          )}
          {node}
        </div>
      );
    });
  }

  function renderProfileFooter(isMini: boolean) {
    const isAdmin = user.role === "ADMIN";
    return (
      <div className="space-y-2 border-t border-slate-100 bg-white p-3">
        {!hideSidebarNotifications && <NotificationBell variant="sidebar" collapsed={isMini} />}
        <div
          className={`flex items-center rounded-xl border border-slate-200 bg-slate-50/70 p-2 ${
            isMini ? "justify-center" : "justify-between gap-2"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EA580C] text-xs font-bold text-white">
              {getInitials(user.fullName)}
            </div>
            {!isMini && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-[#0F172A]">
                    {user.fullName}
                  </span>
                  <span className="shrink-0 rounded border border-orange-200 bg-orange-50 px-1.5 py-0.5 text-[9px] font-extrabold text-[#EA580C]">
                    {isAdmin ? "ADMIN" : "ĐPV"}
                  </span>
                </div>
                <span className="block truncate text-[11px] text-slate-500">{user.email}</span>
              </div>
            )}
          </div>
          {!isMini && (
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Đăng xuất"
              aria-label="Đăng xuất"
              className="shrink-0 cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] overflow-x-clip bg-[#F8FAFC] text-[#0F172A]">
      {/* ================= DESKTOP SIDEBAR (matching StudentShell) ================= */}
      <aside
        className={`sticky top-0 z-30 hidden h-[100dvh] shrink-0 flex-col justify-between border-r border-slate-200 bg-white transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:flex ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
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
          className="absolute top-[18px] -right-3.5 z-40 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs transition hover:border-[#F37021] hover:text-[#F37021]"
        >
          <ChevronLeft
            className={`h-4 w-4 transition-transform duration-300 ${
              collapsed ? "rotate-180" : "rotate-0"
            }`}
            aria-hidden="true"
          />
        </button>

        <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
          {/* Brand Header — identical F-BUS logo to StudentShell */}
          <div className="flex h-16 shrink-0 items-center border-b border-slate-100 px-[18px]">
            <Link href={homeHref} className="flex min-w-0 items-center rounded-xl">
              <img
                src="/brand/fbus-mark-compact.png"
                alt="F-BUS"
                className={`h-10 w-10 shrink-0 object-contain ${collapsed ? "block" : "hidden"}`}
              />
              <img
                src="/brand/fbus-logo.png"
                alt="F-BUS – FPTU Student Shuttle"
                className={`h-9 w-auto max-w-[200px] ${collapsed ? "hidden" : "block"}`}
              />
            </Link>
          </div>

          <div className="p-3">
            {!collapsed && (
              <p className="px-2 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                {roleLabel}
              </p>
            )}
            <nav className="space-y-1" aria-label="Điều hướng chính">
              {renderNavList(collapsed, false)}
            </nav>
          </div>

          {!collapsed && statusWidget && <div className="px-3 pb-3">{statusWidget}</div>}
        </div>

        {renderProfileFooter(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between border-r border-slate-200 bg-white">
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              <div className="flex h-16 items-center justify-between border-b border-slate-100 px-4">
                <Link
                  href={homeHref}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center"
                >
                  <img
                    src="/brand/fbus-logo.png"
                    alt="F-BUS"
                    className="h-8 w-auto max-w-[180px]"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Đóng menu"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="p-3">
                <p className="px-2 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  {roleLabel}
                </p>
                <nav className="space-y-1">{renderNavList(false, true)}</nav>
              </div>
              {statusWidget && <div className="px-3 pb-3">{statusWidget}</div>}
            </div>
            {renderProfileFooter(false)}
          </aside>
        </div>
      )}

      {/* ================= MAIN CONTENT AREA ================= */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar matching StudentShell */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu điều hướng"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-[#0F172A]">{title}</p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#EA580C]">
                {roleLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onMobileNotificationsClick ? (
              <button
                type="button"
                onClick={onMobileNotificationsClick}
                aria-label="Mở tab Thông báo"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-[#F37021] hover:text-[#F37021]"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {mobileUnreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                    {mobileUnreadCount > 99 ? "99+" : mobileUnreadCount}
                  </span>
                )}
              </button>
            ) : (
              <NotificationBell variant="icon" />
            )}
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              aria-label="Đăng xuất"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {headerActions && (
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5 md:hidden">
            {headerActions}
          </div>
        )}

        {/* Desktop Sticky Clean Header matching StudentShell */}
        <header className="sticky top-0 z-20 hidden h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 md:flex lg:px-8">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              {breadcrumb.map((part, idx) => (
                <span key={part} className="flex items-center gap-1.5 whitespace-nowrap">
                  {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-300" />}
                  <span className={idx === breadcrumb.length - 1 ? "text-[#EA580C]" : ""}>
                    {part}
                  </span>
                </span>
              ))}
            </div>
            <h1 className="truncate font-display text-lg font-extrabold tracking-tight text-[#0F172A]">
              {title}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 xl:inline-flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              <span className="font-mono font-semibold text-[#0F172A]">{todayLabel}</span>
            </div>
            {headerActions}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="hidden border-t border-slate-200 bg-white px-6 py-3.5 text-xs text-slate-500 md:block lg:px-8">
          <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4">
            <span>© 2026 FPT University HCMC | Hệ thống điều hành F-BUS</span>
            <span className="font-mono text-[11px] text-slate-400">{roleLabel}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
