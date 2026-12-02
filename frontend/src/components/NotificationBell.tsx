"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { apiFetch, sessionCache } from "@/lib/api";
import { DEMO_NOTIFICATIONS } from "@/lib/demoFallback";
import { formatDateTimeVN } from "@/lib/format";

export interface NotificationItem {
  id: string;
  type?: string;
  title: string;
  message: string;
  isRead?: boolean;
  read?: boolean;
  createdAt?: string;
}

export function NotificationBell({
  variant = "icon",
  collapsed = false,
  inboxHref,
}: {
  variant?: "sidebar" | "icon";
  collapsed?: boolean;
  inboxHref?: string;
}) {
  const rawId = useId();
  const popoverId = `fbus-notif-${rawId.replace(/:/g, "")}`;
  const panelRef = useRef<HTMLDivElement>(null);

  const [items, setItems] = useState<NotificationItem[]>(
    () => (sessionCache.notifications as NotificationItem[] | null) ?? [],
  );
  const [isDemo, setIsDemo] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());
  const [supportsPopover, setSupportsPopover] = useState(true);
  const [fallbackOpen, setFallbackOpen] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await apiFetch<{ notifications?: NotificationItem[]; items?: NotificationItem[] }>(
        "/api/notifications?page=1&limit=10",
      );
      const list = res.notifications ?? res.items ?? [];
      sessionCache.notifications = list;
      setItems(list);
      setIsDemo(false);
    } catch {
      // Backend notification endpoint may not be deployed yet; provide demo preview items.
      sessionCache.notifications = DEMO_NOTIFICATIONS;
      setItems(DEMO_NOTIFICATIONS);
      setIsDemo(true);
    }
  }, []);

  useEffect(() => {
    setSupportsPopover(Object.hasOwn(HTMLElement.prototype, "popover"));
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const el = panelRef.current;
    if (!el || !supportsPopover) return;
    const onToggle = (e: Event) => {
      const toggleEvent = e as ToggleEvent;
      if (toggleEvent.newState === "open") {
        loadNotifications();
      }
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, [supportsPopover, loadNotifications]);

  const unreadCount = items.filter(
    (item) => !(item.isRead ?? item.read ?? false) && !readIds.has(item.id),
  ).length;

  function handleMarkAllRead() {
    setReadIds(new Set(items.map((item) => item.id)));
  }

  function handleTriggerClick() {
    if (!supportsPopover) {
      const next = !fallbackOpen;
      setFallbackOpen(next);
      if (next) loadNotifications();
    }
  }

  return (
    <div className={variant === "sidebar" ? "relative w-full" : "relative"}>
      {variant === "sidebar" ? (
        <button
          type="button"
          popoverTarget={supportsPopover ? popoverId : undefined}
          popoverTargetAction={supportsPopover ? "toggle" : undefined}
          aria-controls={popoverId}
          aria-label={unreadCount > 0 ? `Thông báo mới (${unreadCount})` : "Thông báo mới"}
          title={collapsed ? "Thông báo mới" : undefined}
          onClick={handleTriggerClick}
          className="flex w-full items-center rounded-xl px-[16px] py-2 text-sm font-medium text-slate-600 transition-colors duration-200 hover:bg-black/5 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021]"
        >
          <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
            <Bell className="h-4.5 w-4.5 text-slate-500" aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                className={`absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F37021] px-1 text-[9px] font-bold text-white transition-all duration-200 motion-reduce:transition-none ${
                  collapsed ? "scale-100 opacity-100" : "pointer-events-none scale-75 opacity-0"
                }`}
              >
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </span>
          <span
            aria-hidden={collapsed}
            className={`flex min-w-0 items-center justify-between gap-2 overflow-hidden whitespace-nowrap transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              collapsed
                ? "ml-0 max-w-0 -translate-x-2 opacity-0"
                : "ml-3 max-w-[175px] flex-1 translate-x-0 opacity-100"
            }`}
          >
            <span>Thông báo mới</span>
            {unreadCount > 0 && (
              <span className="rounded-md bg-orange-100 px-1.5 py-0.5 text-[11px] font-bold text-[#F37021]">
                {unreadCount}
              </span>
            )}
          </span>
        </button>
      ) : (
        <button
          type="button"
          popoverTarget={supportsPopover ? popoverId : undefined}
          popoverTargetAction={supportsPopover ? "toggle" : undefined}
          aria-controls={popoverId}
          aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : "Thông báo"}
          onClick={handleTriggerClick}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white/85 text-slate-700 shadow-xs transition hover:border-[#F37021]/40 hover:text-[#F37021]"
        >
          <Bell className="h-4.5 w-4.5" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F37021] px-1 text-[9px] font-bold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      )}

      <div
        ref={panelRef}
        id={popoverId}
        popover={supportsPopover ? "auto" : undefined}
        data-fallback-open={!supportsPopover && fallbackOpen ? "true" : undefined}
        className="fbus-popover w-[min(92vw,22rem)] rounded-2xl border border-slate-200/90 bg-white/95 p-0 text-slate-900 shadow-xl backdrop-blur-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-900">Thông báo</h2>
              {isDemo && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                  Mẫu giao diện
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">Cập nhật chuyến xe &amp; thẻ tháng</p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#F37021] transition hover:bg-orange-50"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Đánh dấu đã đọc
            </button>
          )}
        </div>

        <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Bell className="mx-auto h-6 w-6 text-slate-300" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-slate-600">Chưa có thông báo mới</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Thông báo đôn chỗ, nhắc giờ T-60p / T-30p sẽ hiện tại đây.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const isRead = (item.isRead ?? item.read ?? false) || readIds.has(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => setReadIds((prev) => new Set(prev).add(item.id))}
                  className={`cursor-pointer px-4 py-3 transition hover:bg-slate-50 ${
                    isRead ? "opacity-75" : "bg-orange-50/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                    {!isRead && (
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#F37021]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.message}</p>
                  {item.createdAt && (
                    <p className="mt-1 text-[11px] text-slate-400">
                      {formatDateTimeVN(item.createdAt)}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
