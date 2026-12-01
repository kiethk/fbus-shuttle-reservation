"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bus,
  CalendarX2,
  CheckCircle2,
  Loader2,
  MapPin,
  QrCode,
  Ticket,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ModalDialog } from "@/components/ModalDialog";
import { StatusBadge } from "@/components/StatusBadge";
import { apiFetch, AuthUser, sessionCache } from "@/lib/api";
import {
  getDemoTicketsActive,
  getDemoTicketsHistory,
  MyTicketItem,
} from "@/lib/demoFallback";
import { formatDateTimeVN, formatDateVN, formatTimeVN } from "@/lib/format";

type TicketTab = "active" | "history";

interface CancelReservationResponse {
  message: string;
  status: string;
  strikeApplied: boolean;
  promotedTicketCode: string | null;
}

function QrFrame({ value, size }: { value: string; size: number }) {
  return (
    <div className="relative inline-flex rounded-3xl border border-slate-100 bg-white p-7 shadow-sm">
      <span
        className="absolute top-3 left-3 h-4 w-4 rounded-tl-lg border-t-2 border-l-2 border-[#F37021]"
        aria-hidden="true"
      />
      <span
        className="absolute top-3 right-3 h-4 w-4 rounded-tr-lg border-t-2 border-r-2 border-[#F37021]"
        aria-hidden="true"
      />
      <span
        className="absolute bottom-3 left-3 h-4 w-4 rounded-bl-lg border-b-2 border-l-2 border-[#F37021]"
        aria-hidden="true"
      />
      <span
        className="absolute right-3 bottom-3 h-4 w-4 rounded-br-lg border-r-2 border-b-2 border-[#F37021]"
        aria-hidden="true"
      />
      <div className="relative overflow-hidden rounded-xl bg-white p-1.5">
        <QRCodeSVG value={value} size={size} level="M" />
        <div
          className="animate-scan pointer-events-none absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#F37021]/80 to-transparent"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

export default function MyTicketsPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(() => sessionCache.user);
  const [tab, setTab] = useState<TicketTab>("active");

  const [tickets, setTickets] = useState<MyTicketItem[]>(
    () => (sessionCache.tickets.active?.items as MyTicketItem[] | undefined) ?? [],
  );
  const [loading, setLoading] = useState<boolean>(() => !sessionCache.tickets.active);
  const [demoMode, setDemoMode] = useState<boolean>(
    () => sessionCache.tickets.active?.demoMode ?? false,
  );
  const [hideDemoNotice, setHideDemoNotice] = useState(false);

  const [demoActive, setDemoActive] = useState<MyTicketItem[]>(() => getDemoTicketsActive());
  const [demoHistory, setDemoHistory] = useState<MyTicketItem[]>(() => getDemoTicketsHistory());

  const [qrModalTicket, setQrModalTicket] = useState<MyTicketItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MyTicketItem | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "warn"; text: string } | null>(null);

  const loadTickets = useCallback(
    async (targetTab: TicketTab) => {
      const cached = sessionCache.tickets[targetTab];
      if (cached) {
        setTickets(cached.items as MyTicketItem[]);
        setDemoMode(cached.demoMode);
        setLoading(false);
      } else {
        setLoading(true);
      }

      try {
        const res = await apiFetch<{ reservations?: MyTicketItem[] } | MyTicketItem[]>(
          `/api/reservations/my?tab=${targetTab}`,
        );
        const list = Array.isArray(res) ? res : (res.reservations ?? []);
        sessionCache.tickets[targetTab] = { items: list, demoMode: false };
        setTickets(list);
        setDemoMode(false);
      } catch {
        const fallback = targetTab === "active" ? demoActive : demoHistory;
        sessionCache.tickets[targetTab] = { items: fallback, demoMode: true };
        setDemoMode(true);
        setTickets(fallback);
      } finally {
        setLoading(false);
      }
    },
    [demoActive, demoHistory],
  );

  useEffect(() => {
    apiFetch<AuthUser>("/api/auth/me")
      .then((u) => {
        if (u.role !== "STUDENT") {
          router.replace(u.role === "ADMIN" ? "/admin" : "/coordinator");
          return;
        }
        sessionCache.user = u;
        setUser(u);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    loadTickets(tab);
  }, [userId, tab, loadTickets]);

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    setCancelError("");
    setCancelling(true);
    try {
      if (demoMode) {
        const nextActive = demoActive.filter((t) => t.id !== cancelTarget.id);
        const cancelledItem: MyTicketItem = {
          ...cancelTarget,
          status: "CANCELLED",
          canCancel: false,
        };
        const nextHistory = [cancelledItem, ...demoHistory];
        sessionCache.tickets.active = { items: nextActive, demoMode: true };
        sessionCache.tickets.history = { items: nextHistory, demoMode: true };
        setDemoActive(nextActive);
        setDemoHistory(nextHistory);
        setTickets(tab === "active" ? nextActive : nextHistory);
        setFeedback({
          type: "ok",
          text: `Đã hủy vé ${cancelTarget.ticketCode} trên giao diện mẫu.`,
        });
        setCancelTarget(null);
        return;
      }

      const res = await apiFetch<CancelReservationResponse>(
        `/api/reservations/${cancelTarget.id}/cancel`,
        { method: "POST" },
      );
      setFeedback({
        type: res.strikeApplied ? "warn" : "ok",
        text: res.promotedTicketCode
          ? `${res.message} (Đã tự động đôn vé ${res.promotedTicketCode})`
          : res.message,
      });
      if (res.strikeApplied) {
        window.dispatchEvent(new Event("fbus:user-updated"));
      }
      setCancelTarget(null);
      await loadTickets(tab);
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : "Hủy vé thất bại");
    } finally {
      setCancelling(false);
    }
  }

  if (!user) {
    return (
      <main className="fbus-ambient-bg flex min-h-screen items-center justify-center p-6">
        <div className="liquid-glass rounded-2xl px-6 py-4 text-sm font-medium text-slate-600">
          Đang tải danh sách vé...
        </div>
      </main>
    );
  }

  const isLateCancel =
    cancelTarget?.status === "CONFIRMED" &&
    Boolean(cancelTarget.cancelDeadline && new Date() > new Date(cancelTarget.cancelDeadline));

  const primaryTickets =
    tab === "active"
      ? tickets.filter((t) => t.status === "CONFIRMED" || t.status === "BOARDED")
      : [];
  const compactTickets =
    tab === "active"
      ? tickets.filter((t) => t.status !== "CONFIRMED" && t.status !== "BOARDED")
      : tickets;

  return (
    <AppShell user={user} breadcrumb="Vé của tôi" title="Vé điện tử F-BUS">
      <div className="mx-auto max-w-6xl space-y-6">
        {demoMode && !hideDemoNotice && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900">
            <span>
              Đang hiển thị <strong>dữ liệu mẫu giao diện</strong> để bạn test vé QR (API{" "}
              <code className="font-mono">GET /api/reservations/my</code> sẽ tự nối khi BE T-08 merge
              lên dev).
            </span>
            <button
              type="button"
              onClick={() => setHideDemoNotice(true)}
              aria-label="Ẩn thông báo mẫu"
              className="rounded-lg p-1 text-amber-700 hover:bg-amber-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {feedback && (
          <div
            role="status"
            className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-sm ${
              feedback.type === "warn"
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === "warn" ? (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Đóng thông báo"
              className="rounded-lg p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Header Row + Dark Navy Active Pill Tabs (matching Stitch 04 & 05) */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
              Vé điện tử F-BUS
            </h2>
            <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-bold text-[#F37021]">
              {tickets.length} Chuyến đặt
            </span>
          </div>

          <div className="liquid-glass grid grid-cols-2 rounded-full p-1 text-xs font-semibold sm:inline-flex">
            <button
              type="button"
              onClick={() => setTab("active")}
              className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 transition ${
                tab === "active"
                  ? "bg-[#0F172A] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>Đang hoạt động</span>
              {tab === "active" && (
                <span className="rounded-full bg-[#F37021] px-1.5 py-0.2 text-[10px] font-bold text-white">
                  {tickets.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab("history")}
              className={`rounded-full px-4 py-2 transition ${
                tab === "history"
                  ? "bg-[#0F172A] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Lịch sử chuyến
            </button>
          </div>
        </div>

        {/* Loading / Empty / Ticket Lists */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="liquid-glass h-56 animate-pulse rounded-3xl p-6" />
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <div className="liquid-glass rounded-3xl p-10 text-center">
            <Ticket className="mx-auto h-9 w-9 text-slate-300" aria-hidden="true" />
            <p className="mt-3 font-display text-base font-bold text-slate-700">
              {tab === "active" ? "Bạn chưa có vé nào đang hoạt động" : "Chưa có lịch sử vé"}
            </p>
            {tab === "active" && (
              <Link
                href="/trips"
                className="liquid-glass-orange mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white"
              >
                <span>Tra chuyến ngay</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {/* ===== DESKTOP FEATURED 2-CARD SPLIT FOR CONFIRMED / BOARDED ===== */}
            {primaryTickets.map((ticket) => {
              const showCancel =
                tab === "active" && ticket.canCancel && ticket.status !== "BOARDED";
              return (
                <div key={ticket.id}>
                  {/* Desktop 2-Card Split (matching Stitch 04) */}
                  <div className="hidden gap-5 lg:grid lg:grid-cols-12">
                    {/* Left Card (7 cols): Warm Peach-White Glass Ticket Details */}
                    <section className="liquid-glass flex flex-col justify-between rounded-3xl bg-gradient-to-br from-white/85 via-white/80 to-orange-50/75 p-6 lg:col-span-7">
                      <div className="space-y-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge status={ticket.status} />
                          <span className="rounded-full border border-slate-200 bg-white/85 px-3 py-1 font-mono text-xs font-bold text-slate-700">
                            #{ticket.ticketCode}
                          </span>
                          <span className="rounded-full border border-slate-200 bg-white/75 px-3 py-1 text-xs font-medium text-slate-600">
                            {formatDateVN(ticket.tripInfo.departureTime)}
                          </span>
                        </div>

                        {/* Inner White Route Box */}
                        <div className="rounded-2xl border border-white bg-white/90 p-5 shadow-xs">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-[#F37021] px-2 py-0.5 text-[10px] font-bold tracking-wider text-white uppercase">
                              Tuyến F-BUS
                            </span>
                            <span className="text-xs font-medium text-slate-500">
                              {ticket.entryType === "WALK_IN" ? "Lên xe Walk-in" : "Đặt chỗ trực tuyến"}
                            </span>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-4">
                            <div>
                              <p className="font-display text-3xl font-extrabold text-[#0F172A]">
                                {formatTimeVN(ticket.tripInfo.departureTime)}
                              </p>
                              <p className="mt-0.5 font-display text-sm font-bold text-slate-900">
                                {ticket.tripInfo.origin}
                              </p>
                              <p className="text-[11px] text-slate-400">Điểm đón</p>
                            </div>

                            <div className="flex flex-1 flex-col items-center gap-1 px-2">
                              <div className="flex w-full items-center gap-2">
                                <span className="h-px flex-1 bg-orange-200" />
                                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-orange-200 bg-orange-50 text-[#F37021]">
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                                <span className="h-px flex-1 bg-orange-200" />
                              </div>
                              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                                Tuyến thẳng Campus
                              </span>
                            </div>

                            <div className="text-right">
                              <p className="text-[11px] font-medium text-slate-400">Điểm trả</p>
                              <p className="mt-0.5 font-display text-lg font-extrabold text-[#F37021]">
                                {ticket.tripInfo.destination}
                              </p>
                            </div>
                          </div>

                          {ticket.tripInfo.addressNote && (
                            <p className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                              <MapPin className="h-3.5 w-3.5 text-[#F37021]" aria-hidden="true" />
                              <span>{ticket.tripInfo.addressNote}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                        {showCancel ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelError("");
                              setCancelTarget(ticket);
                            }}
                            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 shadow-xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <CalendarX2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hủy vé</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Đã điểm danh lên xe
                          </span>
                        )}

                        <span className="text-xs text-slate-500">
                          {ticket.cancelDeadline
                            ? `Hủy miễn phạt trước ${formatTimeVN(ticket.cancelDeadline)}`
                            : "Vé đã được xác nhận"}
                        </span>
                      </div>
                    </section>

                    {/* Right Card (5 cols): White Glass QR Card */}
                    <section className="liquid-glass flex flex-col items-center justify-between rounded-3xl p-6 text-center lg:col-span-5">
                      <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 uppercase">
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          Quét vé tại cửa xe
                        </span>
                        <p className="mt-1.5 text-xs text-slate-500">
                          Đưa mã QR cho Điều phối viên khi lên xe
                        </p>
                      </div>

                      <div className="my-4">
                        <QrFrame value={ticket.qrData || ticket.ticketCode} size={168} />
                      </div>

                      <div className="w-full space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                          <span>Mã vé: {ticket.ticketCode}</span>
                          <span
                            className={`font-bold ${
                              ticket.status === "BOARDED" ? "text-emerald-600" : "text-[#F37021]"
                            }`}
                          >
                            {ticket.status === "BOARDED" ? "ĐÃ LÊN XE" : "SẴN SÀNG"}
                          </span>
                        </div>
                        <div
                          className={`h-1 w-full rounded-full ${
                            ticket.status === "BOARDED" ? "bg-emerald-500" : "bg-[#F37021]"
                          }`}
                        />
                      </div>
                    </section>
                  </div>

                  {/* Mobile Boarding Pass Card (matching Stitch 05) */}
                  <article className="liquid-glass rounded-3xl p-5 lg:hidden">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={ticket.status} />
                      <span className="font-mono text-xs font-bold text-slate-500">
                        {ticket.ticketCode}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-bold tracking-wider text-[#F37021] uppercase">
                          Khởi hành
                        </p>
                        <p className="font-display text-2xl font-extrabold text-[#0F172A]">
                          {formatTimeVN(ticket.tripInfo.departureTime)}
                        </p>
                        <p className="text-xs font-bold text-slate-900">{ticket.tripInfo.origin}</p>
                        {ticket.tripInfo.addressNote && (
                          <p className="text-[11px] text-slate-400">
                            {ticket.tripInfo.addressNote}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-1 px-1">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full border border-orange-200 bg-orange-50 text-[#F37021]">
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          {formatDateVN(ticket.tripInfo.departureTime)}
                        </span>
                      </div>

                      <div className="text-right">
                        <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                          Đến nơi
                        </p>
                        <p className="mt-0.5 font-display text-base font-extrabold text-[#0F172A]">
                          {ticket.tripInfo.destination}
                        </p>
                      </div>
                    </div>

                    <div className="my-5 flex justify-center">
                      <QrFrame value={ticket.qrData || ticket.ticketCode} size={188} />
                    </div>

                    <div className="flex items-center justify-between border-b border-dashed border-slate-200 pb-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
                        LIVE QR · {ticket.ticketCode}
                      </span>
                      <span className="text-slate-500">
                        {ticket.cancelDeadline
                          ? `Hủy miễn phạt < ${formatTimeVN(ticket.cancelDeadline)}`
                          : "Đã xác nhận"}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500">
                        {ticket.status === "BOARDED"
                          ? "Đã điểm danh lên xe"
                          : "Quét QR khi lên cửa xe"}
                      </span>
                      {showCancel && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelError("");
                            setCancelTarget(ticket);
                          }}
                          className="font-bold text-rose-600 hover:underline"
                        >
                          Hủy vé chuyến này
                        </button>
                      )}
                    </div>
                  </article>
                </div>
              );
            })}

            {/* ===== WAITLISTED & HISTORY COMPACT CARDS (matching Stitch 04 bottom & 05 bottom) ===== */}
            {compactTickets.map((ticket) => {
              const showCancel =
                tab === "active" && ticket.canCancel && ticket.status !== "BOARDED";
              return (
                <article
                  key={ticket.id}
                  className="liquid-glass rounded-3xl p-5 transition hover:border-[#F37021]/30"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge
                          status={ticket.status}
                          waitlistPosition={ticket.waitlistPosition}
                        />
                        <span className="font-mono text-xs font-bold text-slate-500">
                          {ticket.ticketCode}
                        </span>
                        {ticket.status === "WAITLISTED" && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            Tự động đôn chỗ hoặc vớt tại bến
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <span className="font-display text-xl font-extrabold text-[#0F172A]">
                          {formatTimeVN(ticket.tripInfo.departureTime)}
                        </span>
                        <span className="font-display text-sm font-bold text-slate-800">
                          {ticket.tripInfo.origin} → {ticket.tripInfo.destination}
                        </span>
                        <span className="text-xs text-slate-500">
                          · {formatDateVN(ticket.tripInfo.departureTime)}
                        </span>
                      </div>

                      {ticket.status === "WAITLISTED" && (
                        <p className="pt-0.5 text-xs text-slate-500">
                          Tự động cấp vé ngay khi có sinh viên hủy chỗ
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {tab === "active" && (
                        <button
                          type="button"
                          onClick={() => setQrModalTicket(ticket)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#0F172A] shadow-xs transition hover:border-[#F37021]/40 hover:text-[#F37021]"
                        >
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Xem QR</span>
                        </button>
                      )}

                      {showCancel && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelError("");
                            setCancelTarget(ticket);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hủy giữ chỗ</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* QR Code Modal for Waitlist Tickets */}
      <ModalDialog
        open={Boolean(qrModalTicket)}
        onClose={() => setQrModalTicket(null)}
        title={`Mã QR vé ${qrModalTicket?.ticketCode ?? ""}`}
        subtitle={
          qrModalTicket
            ? `${qrModalTicket.tripInfo.origin} → ${qrModalTicket.tripInfo.destination} · ${formatDateTimeVN(
                qrModalTicket.tripInfo.departureTime,
              )}`
            : undefined
        }
      >
        {qrModalTicket && (
          <div className="space-y-4 text-center">
            <StatusBadge
              status={qrModalTicket.status}
              waitlistPosition={qrModalTicket.waitlistPosition}
            />
            <div className="flex justify-center">
              <QrFrame value={qrModalTicket.qrData || qrModalTicket.ticketCode} size={196} />
            </div>
            <p className="text-xs text-slate-600">
              Đưa mã này cho Điều phối viên khi mở Boarding để vớt ghế trống tại bến.
            </p>
          </div>
        )}
      </ModalDialog>

      {/* Cancel Ticket Confirmation Modal */}
      <ModalDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={
          cancelTarget?.status === "WAITLISTED" ? "Xác nhận hủy hàng chờ" : "Xác nhận hủy vé F-BUS"
        }
        subtitle={
          cancelTarget
            ? `${cancelTarget.ticketCode} · ${cancelTarget.tripInfo.origin} → ${cancelTarget.tripInfo.destination}`
            : undefined
        }
      >
        {cancelTarget && (
          <div className="space-y-4">
            {cancelError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{cancelError}</span>
              </div>
            )}

            {isLateCancel ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-800">
                <strong>Cảnh báo quá hạn T-30 phút:</strong> Đã qua{" "}
                <strong>{formatTimeVN(cancelTarget.cancelDeadline!)}</strong>. Nếu hủy vé lúc này,
                hệ thống sẽ cộng <strong>+1 Strike</strong> (đủ 3 Strike bị khóa đặt chỗ online 7
                ngày).
              </div>
            ) : cancelTarget.status === "CONFIRMED" ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                Hủy miễn phạt trước{" "}
                <strong>
                  {cancelTarget.cancelDeadline ? formatTimeVN(cancelTarget.cancelDeadline) : "T-30p"}
                </strong>
                . Chỗ của bạn sẽ tự động chuyển cho người đứng đầu hàng chờ (#1). Lưu ý tối đa 2
                lần hủy trên mỗi chuyến.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
                Bạn sẽ rời khỏi hàng chờ của chuyến này (không bị tính Strike). Nếu đặt lại sau, bạn
                sẽ xếp ở cuối hàng chờ.
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                autoFocus
                onClick={() => setCancelTarget(null)}
                className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 active:scale-[0.98]"
              >
                Giữ vé
              </button>
              <button
                type="button"
                disabled={cancelling}
                onClick={handleConfirmCancel}
                className="inline-flex items-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 active:scale-[0.98] disabled:opacity-60"
              >
                {cancelling && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{cancelling ? "Đang hủy..." : "Xác nhận hủy"}</span>
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
