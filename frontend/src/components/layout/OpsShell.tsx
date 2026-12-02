"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bus,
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

      const baseClasses = `flex w-full items-center rounded-xl py-2.5 text-[13px] transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021] ${
        isMini ? "justify-center px-0" : "px-3"
      } ${
        item.active
          ? "bg-orange-50/95 font-semibold text-[#F37021] shadow-xs ring-1 ring-[#F37021]/20"
          : "font-medium text-slate-600 hover:bg-white/80 hover:text-slate-900"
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
                <span className="animate-pulse rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-xs ring-1 ring-white/60">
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
            className={`group ${baseClasses}`}
          >
            {inner}
          </button>
        );

      return (
        <div key={item.key}>
          {showSection && (
            <p
              className={`px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 ${
                idx === 0 ? "pb-1.5 pt-1" : "pb-1.5 pt-4"
              }`}
            >
              {item.section}
            </p>
          )}
          {!item.section && idx === 0 && !isMini && (
            <p className="px-3 pb-1.5 pt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Điều hướng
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
      <div className="space-y-2 border-t border-slate-200/60 bg-white/40 p-3">
        <NotificationBell variant="sidebar" collapsed={isMini} />
        <div
          className={`liquid-glass flex items-center rounded-xl p-2 shadow-xs ${
            isMini ? "justify-center" : "justify-between gap-2"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="liquid-glass-orange flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm ring-2 ring-white/60">
              {getInitials(user.fullName)}
            </div>
            {!isMini && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-slate-900">
                    {user.fullName}
                  </span>
                  <span className="shrink-0 rounded border border-orange-300 bg-orange-100 px-1.5 py-0.2 text-[9px] font-extrabold text-orange-700">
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
              className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fbus-ambient-bg relative flex min-h-screen overflow-x-clip text-slate-900">
      {/* Ambient Liquid Light Background Blobs (matching AppShell & Stitch 09) */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-[10%] -top-[18%] h-[50rem] w-[50rem] rounded-full bg-gradient-to-tr from-orange-200/40 via-amber-100/30 to-transparent blur-[110px]" />
        <div className="absolute -right-[15%] top-[25%] h-[45rem] w-[45rem] rounded-full bg-gradient-to-br from-blue-200/35 via-teal-100/30 to-transparent blur-[120px]" />
        <div className="absolute -bottom-[20%] left-[20%] h-[40rem] w-[55rem] rounded-full bg-gradient-to-t from-orange-100/30 via-indigo-100/20 to-transparent blur-[130px]" />
      </div>

      {/* ================= DESKTOP LIQUID GLASS COLLAPSIBLE SIDEBAR ================= */}
      <aside
        className={`liquid-glass-sidebar sticky top-0 z-30 hidden h-dvh shrink-0 flex-col justify-between transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none md:flex ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        {/* Signature Edge Collapse / Expand Toggle matching AppShell */}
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
          className="absolute -right-3.5 top-[18px] z-40 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200/90 bg-white text-slate-500 shadow-sm transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:scale-105 hover:border-[#F37021]/40 hover:text-[#F37021] active:scale-95"
        >
          <ChevronLeft
            className={`h-4 w-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              collapsed ? "rotate-180" : "rotate-0"
            }`}
            aria-hidden="true"
          />
        </button>

        <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
          {/* Brand Header */}
          <div className="flex h-16 shrink-0 items-center border-b border-black/5 px-[18px]">
            <Link href={homeHref} className="flex min-w-0 items-center rounded-xl">
              <div className="liquid-glass-orange flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ring-2 ring-white/60">
                <Bus className="h-5 w-5" aria-hidden="true" />
              </div>
              {!collapsed && (
                <div className="ml-3 flex flex-col whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-[17px] font-bold leading-none tracking-tight text-slate-900">
                      F-BUS
                    </span>
                    <span className="h-1 w-1 rounded-full bg-[#F37021]" aria-hidden="true" />
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[#F37021]">
                      FPTU
                    </span>
                  </div>
                  <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                    {roleLabel}
                  </span>
                </div>
              )}
            </Link>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1 p-3" aria-label="Điều hướng chính">
            {renderNavList(collapsed, false)}
          </nav>

          {/* Role Status Widget */}
          {!collapsed && statusWidget && <div className="px-3 pb-3">{statusWidget}</div>}
        </div>

        {/* Bottom User Profile */}
        {renderProfileFooter(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="liquid-glass-sidebar relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between">
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              <div className="flex h-16 items-center justify-between border-b border-black/5 px-4">
                <Link
                  href={homeHref}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5"
                >
                  <div className="liquid-glass-orange flex h-9 w-9 items-center justify-center rounded-xl text-white">
                    <Bus className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-base font-bold leading-none text-slate-900">
                        F-BUS
                      </span>
                      <span className="text-[10px] font-bold uppercase text-[#F37021]">FPTU</span>
                    </div>
                    <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-500">
                      {roleLabel}
                    </p>
                  </div>
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Đóng menu"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-black/5"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1 p-3">{renderNavList(false, true)}</nav>
              {statusWidget && <div className="px-3 pb-3">{statusWidget}</div>}
            </div>
            {renderProfileFooter(false)}
          </aside>
        </div>
      )}

      {/* ================= MAIN CONTENT AREA ================= */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar matching AppShell */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-black/5 bg-white/80 px-4 py-3 backdrop-blur-xl md:hidden">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu điều hướng"
              className="liquid-glass flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-700"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold text-[#0F172A]">{title}</p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#F37021]">
                {roleLabel}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <NotificationBell variant="icon" />
            <button
              type="button"
              disabled={loggingOut}
              onClick={handleLogout}
              aria-label="Đăng xuất"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white/85 text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {headerActions && (
          <div className="flex flex-wrap items-center gap-2 border-b border-black/5 bg-white/55 px-4 py-2.5 backdrop-blur-md md:hidden">
            {headerActions}
          </div>
        )}

        {/* Desktop Sticky Frosted Header matching AppShell & Stitch 09 */}
        <header className="sticky top-0 z-20 hidden h-16 items-center justify-between gap-4 border-b border-black/5 bg-white/55 px-6 backdrop-blur-xl md:flex lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              {breadcrumb.map((part, idx) => (
                <span key={part} className="flex items-center gap-1.5 whitespace-nowrap">
                  {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
                  <span
                    className={
                      idx === breadcrumb.length - 1 ? "font-semibold text-[#F37021]" : ""
                    }
                  >
                    {part}
                  </span>
                </span>
              ))}
            </div>
            <span className="h-4 w-px bg-slate-200" aria-hidden="true" />
            <h1 className="truncate font-display text-base font-bold text-[#0F172A]">{title}</h1>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="liquid-glass hidden items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-700 lg:inline-flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
              <span className="font-semibold text-slate-900">Hệ thống Trực tuyến</span>
              <span className="text-slate-300">|</span>
              <span className="font-mono text-slate-600">{todayLabel}</span>
            </div>
            {headerActions}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="hidden border-t border-black/5 bg-white/40 px-6 py-4 text-xs text-slate-500 backdrop-blur-md md:block lg:px-8">
          <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-4">
            <span>© 2026 FPT University HCMC · Tuyến xe buýt nội khu F-BUS</span>
            <div className="flex items-center gap-5 font-medium">
              <span className="text-slate-500">Nội quy đi xe</span>
              <span className="text-slate-500">Bản đồ trạm</span>
              <span className="text-slate-500">Báo sự cố</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
