"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, CheckCheck, Loader2 } from "lucide-react";
import { apiFetch, sessionCache } from "@/lib/api";
import { formatDateTimeVN } from "@/lib/format";
import type { NotificationItem } from "@/types/student";

export type { NotificationItem };

function isNotificationRead(item: NotificationItem): boolean {
  return Boolean(item.isRead ?? item.read ?? false);
}

let inflightNotificationsFetch: Promise<NotificationItem[]> | null = null;

function fetchBellNotifications(): Promise<NotificationItem[]> {
  if (!inflightNotificationsFetch) {
    inflightNotificationsFetch = apiFetch<{
      notifications?: NotificationItem[];
      items?: NotificationItem[];
    }>("/api/notifications?page=1&limit=10")
      .then((res) => {
        const list = res.items ?? res.notifications ?? [];
        sessionCache.notifications = list;
        return list;
      })
      .finally(() => {
        inflightNotificationsFetch = null;
      });
  }
  return inflightNotificationsFetch;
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
  const [markingAll, setMarkingAll] = useState(false);
  const [supportsPopover, setSupportsPopover] = useState(true);
  const [fallbackOpen, setFallbackOpen] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const list = await fetchBellNotifications();
      setItems(list);
    } catch {
      // Keep existing snapshot on transient network error
    }
  }, []);

  useEffect(() => {
    setSupportsPopover(Object.hasOwn(HTMLElement.prototype, "popover"));
    void loadNotifications();

    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string }>).detail;
      if (detail?.source === "bell" && Array.isArray(sessionCache.notifications)) {
        setItems(sessionCache.notifications as NotificationItem[]);
        return;
      }
      void loadNotifications();
    };
    window.addEventListener("fbus:notifications-updated", onUpdated);
    return () => {
      window.removeEventListener("fbus:notifications-updated", onUpdated);
    };
  }, [loadNotifications]);

  useEffect(() => {
    const el = panelRef.current;
    if (!el || !supportsPopover) return;
    const onToggle = (e: Event) => {
      const toggleEvent = e as ToggleEvent;
      if (toggleEvent.newState === "open") {
        void loadNotifications();
      }
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, [supportsPopover, loadNotifications]);

  const unreadItems = items.filter((item) => !isNotificationRead(item));
  const unreadCount = unreadItems.length;

  function closePopover() {
    if (supportsPopover) {
      try {
        panelRef.current?.hidePopover();
      } catch {
        // Ignore if already closed
      }
    } else {
      setFallbackOpen(false);
    }
  }

  async function handleMarkRead(item: NotificationItem) {
    if (isNotificationRead(item)) return;
    const prevItems = items;
    const nextItems = items.map((n) =>
      n.id === item.id ? { ...n, isRead: true, read: true } : n,
    );
    setItems(nextItems);
    sessionCache.notifications = nextItems;

    try {
      await apiFetch<{ read: boolean }>(`/api/notifications/${item.id}/read`, {
        method: "PATCH",
      });
      window.dispatchEvent(
        new CustomEvent("fbus:notifications-updated", { detail: { source: "bell" } }),
      );
    } catch {
      setItems(prevItems);
      sessionCache.notifications = prevItems;
    }
  }

  async function handleMarkAllRead() {
    if (unreadItems.length === 0 || markingAll) return;
    setMarkingAll(true);
    const targets = unreadItems.map((i) => i.id);
    const results = await Promise.allSettled(
      targets.map((id) =>
        apiFetch<{ read: boolean }>(`/api/notifications/${id}/read`, {
          method: "PATCH",
        }),
      ),
    );
    const succeeded = new Set<string>();
    results.forEach((res, idx) => {
      if (res.status === "fulfilled") {
        succeeded.add(targets[idx]);
      }
    });

    if (succeeded.size > 0) {
      setItems((prev) => {
        const updated = prev.map((n) =>
          succeeded.has(n.id) ? { ...n, isRead: true, read: true } : n,
        );
        sessionCache.notifications = updated;
        return updated;
      });
      window.dispatchEvent(
        new CustomEvent("fbus:notifications-updated", { detail: { source: "bell" } }),
      );
    }
    setMarkingAll(false);
  }

  function handleTriggerClick() {
    if (!supportsPopover) {
      const next = !fallbackOpen;
      setFallbackOpen(next);
      if (next) void loadNotifications();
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
          className="flex min-h-11 w-full items-center rounded-xl px-[16px] py-2 font-[family-name:var(--font-ui)] text-sm font-medium text-slate-600 transition-colors duration-200 hover:bg-slate-50 hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021]"
        >
          <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
            <Bell className="h-[18px] w-[18px] text-slate-500" aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                className={`absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F37021] px-1 font-mono text-[9px] font-bold text-white transition-all duration-200 motion-reduce:transition-none ${
                  collapsed
                    ? "scale-100 opacity-100"
                    : "pointer-events-none scale-75 opacity-0"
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
              <span className="rounded-md bg-orange-50 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#F37021]">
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
          className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-[#F37021]/40 hover:text-[#F37021]"
        >
          <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F37021] px-1 font-mono text-[9px] font-bold text-white">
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
        className="fbus-popover w-[min(92vw,22rem)] rounded-2xl border border-slate-200 bg-white p-0 text-[#0F172A] shadow-xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <div>
            <h2 className="font-display text-sm font-bold text-[#0F172A]">Thông báo</h2>
            <p className="text-xs text-slate-500">Cập nhật chuyến xe, ví &amp; thẻ F-BUS</p>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={() => void handleMarkAllRead()}
              className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-[#F37021] transition hover:bg-orange-50 disabled:opacity-50"
            >
              {markingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Đọc tất cả</span>
            </button>
          )}
        </div>

        <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
          {items.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <Bell className="mx-auto h-6 w-6 text-slate-300" aria-hidden="true" />
              <p className="mt-2 text-sm font-semibold text-slate-600">Chưa có thông báo mới</p>
              <p className="mt-0.5 text-xs text-slate-400">
                Thông báo đôn chỗ, nhắc giờ T-60p / T-30p và hoàn tiền ví sẽ hiện tại đây.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const read = isNotificationRead(item);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void handleMarkRead(item)}
                  className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                    read ? "opacity-75" : "bg-orange-50/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0F172A]">{item.title}</p>
                    {!read && (
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#F37021]"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{item.message}</p>
                  {item.createdAt && (
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      {formatDateTimeVN(item.createdAt)}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>

        {inboxHref && (
          <div className="border-t border-slate-100 p-2">
            <Link
              href={inboxHref}
              onClick={closePopover}
              className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl font-[family-name:var(--font-ui)] text-xs font-bold text-[#F37021] transition hover:bg-orange-50"
            >
              <span>Xem tất cả thông báo &amp; Strike</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
