"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatDateTimeVN } from "@/lib/format";
import type {
  NotificationItem,
  NotificationPageResponse,
} from "@/types/student";

type InboxFilter = "all" | "unread";
const PAGE_LIMIT = 20;

function isRead(item: NotificationItem): boolean {
  return Boolean(item.isRead ?? item.read ?? false);
}

function getContextLink(
  item: NotificationItem,
): { href: string; label: string } | null {
  const type = (item.type || "").toUpperCase();
  if (
    type === "PROMOTED" ||
    type === "REMINDER_60" ||
    type === "REMINDER_30" ||
    type === "SINGLE_TRIP_PAID" ||
    type === "TRIP_CANCELLED" ||
    type === "BACKUP_TRIP"
  ) {
    return { href: "/my-tickets", label: "Mở Vé của tôi" };
  }
  if (
    type === "WALLET_REFUND" ||
    type === "PASS_EXPIRING" ||
    type === "PASS_ACTIVATED"
  ) {
    return { href: "/pass", label: "Xem Thẻ & Ví" };
  }
  if (type === "STRIKE_LOCKED") {
    return { href: "#appeals", label: "Xem Strike & Khiếu nại" };
  }
  if (item.tripId) {
    return { href: "/trips", label: "Xem lịch chuyến" };
  }
  return null;
}

export interface NotificationContextAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

export function NotificationInbox({
  contextResolver,
}: {
  contextResolver?: (item: NotificationItem) => NotificationContextAction | null;
} = {}) {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  const loadPage = useCallback(async (targetPage: number, silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const res = await apiFetch<NotificationPageResponse>(
        `/api/notifications?page=${targetPage}&limit=${PAGE_LIMIT}`,
      );
      setItems(res.items ?? []);
      setTotal(res.total ?? 0);
    } catch (err) {
      if (!silent) {
        setError(
          err instanceof Error
            ? err.message
            : "Không thể tải danh sách thông báo.",
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPage(page);
  }, [page, loadPage]);

  useEffect(() => {
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string }>).detail;
      if (detail?.source === "inbox") return;
      void loadPage(page, true);
    };
    window.addEventListener("fbus:notifications-updated", onUpdated);
    return () =>
      window.removeEventListener("fbus:notifications-updated", onUpdated);
  }, [page, loadPage]);

  const unreadItems = items.filter((n) => !isRead(n));
  const visibleItems = filter === "unread" ? unreadItems : items;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

  async function handleMarkRead(item: NotificationItem) {
    if (isRead(item)) return;
    const prev = items;
    setItems((curr) =>
      curr.map((n) =>
        n.id === item.id ? { ...n, isRead: true, read: true } : n,
      ),
    );
    try {
      await apiFetch<{ read: boolean }>(`/api/notifications/${item.id}/read`, {
        method: "PATCH",
      });
      window.dispatchEvent(
        new CustomEvent("fbus:notifications-updated", { detail: { source: "inbox" } }),
      );
    } catch {
      setItems(prev);
    }
  }

  async function handleMarkAllRead() {
    if (unreadItems.length === 0 || markingAll) return;
    setMarkingAll(true);
    const ids = unreadItems.map((i) => i.id);
    const results = await Promise.allSettled(
      ids.map((id) =>
        apiFetch<{ read: boolean }>(`/api/notifications/${id}/read`, {
          method: "PATCH",
        }),
      ),
    );

    const succeeded = new Set<string>();
    results.forEach((res, idx) => {
      if (res.status === "fulfilled") {
        succeeded.add(ids[idx]);
      }
    });

    if (succeeded.size > 0) {
      setItems((prev) =>
        prev.map((n) =>
          succeeded.has(n.id) ? { ...n, isRead: true, read: true } : n,
        ),
      );
      window.dispatchEvent(
        new CustomEvent("fbus:notifications-updated", { detail: { source: "inbox" } }),
      );
    }
    setMarkingAll(false);
  }

  return (
    <section className="fbus-card overflow-hidden rounded-3xl">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
            Hộp thư thông báo
          </h2>
          <p className="text-xs text-slate-500">
            Tổng <span className="font-mono font-semibold text-[#0F172A]">{total}</span> thông báo
            {unreadItems.length > 0 && (
              <>
                {" "}
                ·{" "}
                <span className="font-semibold text-[#F37021]">
                  {unreadItems.length} chưa đọc trang này
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Lọc thông báo"
            className="inline-flex rounded-xl border border-slate-200 bg-[#F8FAFC] p-1 font-[family-name:var(--font-ui)] text-xs font-semibold"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filter === "all"}
              onClick={() => setFilter("all")}
              className={`min-h-11 rounded-lg px-3.5 py-2 transition ${
                filter === "all"
                  ? "bg-[#0F172A] text-white"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              Tất cả
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filter === "unread"}
              onClick={() => setFilter("unread")}
              className={`min-h-11 rounded-lg px-3.5 py-2 transition ${
                filter === "unread"
                  ? "bg-[#0F172A] text-white"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              Chưa đọc
            </button>
          </div>

          <button
            type="button"
            disabled={unreadItems.length === 0 || markingAll}
            onClick={() => void handleMarkAllRead()}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 font-[family-name:var(--font-ui)] text-xs font-bold text-[#F37021] transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {markingAll ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>Đánh dấu đã đọc</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="m-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadPage(page)}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3 p-5 sm:p-6">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="fbus-skeleton h-20 w-full rounded-2xl" />
          ))}
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <Bell className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
          <p className="mt-3 font-display text-base font-bold text-[#0F172A]">
            {filter === "unread"
              ? "Bạn đã đọc hết thông báo trang này"
              : "Chưa có thông báo nào"}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {visibleItems.map((item) => {
            const read = isRead(item);
            const ctxLink: NotificationContextAction | null = contextResolver
              ? contextResolver(item)
              : getContextLink(item);
            return (
              <li
                key={item.id}
                className={`px-5 py-4 transition sm:px-6 ${
                  read ? "bg-white" : "bg-orange-50/40"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => void handleMarkRead(item)}
                    className="min-w-0 flex-1 cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-2">
                      {!read && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[#F37021]"
                          aria-label="Chưa đọc"
                        />
                      )}
                      <p className="font-display text-sm font-bold text-[#0F172A]">
                        {item.title}
                      </p>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {item.message}
                    </p>
                    {item.createdAt && (
                      <p className="mt-2 font-mono text-[11px] text-slate-400">
                        {formatDateTimeVN(item.createdAt)}
                      </p>
                    )}
                  </button>

                  {ctxLink &&
                    (ctxLink.href ? (
                      <Link
                        href={ctxLink.href}
                        onClick={() => {
                          void handleMarkRead(item);
                          ctxLink.onClick?.();
                        }}
                        className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 font-[family-name:var(--font-ui)] text-xs font-bold text-[#F37021] transition hover:border-[#F37021] hover:bg-orange-50"
                      >
                        <span>{ctxLink.label}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          void handleMarkRead(item);
                          ctxLink.onClick?.();
                        }}
                        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 font-[family-name:var(--font-ui)] text-xs font-bold text-[#F37021] transition hover:border-[#F37021] hover:bg-orange-50"
                      >
                        <span>{ctxLink.label}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3.5 sm:px-6">
          <span className="font-mono text-xs text-slate-500">
            Trang {page} / {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex h-11 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Trước</span>
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex h-11 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
            >
              <span>Sau</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
