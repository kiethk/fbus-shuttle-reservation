"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  Ticket,
  X,
} from "lucide-react";
import { StudentShell } from "@/components/layout/StudentShell";
import { StrikeAppealBanner } from "@/components/notifications/StrikeAppealBanner";
import { ActiveRide3DPanel } from "@/components/tickets/ActiveRide3DPanel";
import { BoardingPassModal } from "@/components/tickets/BoardingPassModal";
import { CancelTicketModal } from "@/components/tickets/CancelTicketModal";
import { TicketCard } from "@/components/tickets/TicketCard";
import { TrackBusModal } from "@/components/tickets/TrackBusModal";
import { StudentPageSkeleton, TicketCardSkeleton } from "@/components/ui/Skeleton";
import { useStudentSession } from "@/hooks/useStudentSession";
import { ApiError, apiFetch } from "@/lib/api";
import { saveCheckoutSession } from "@/lib/checkoutStorage";
import type { CheckoutResponse, MyTicketItem } from "@/types/student";

type TicketTab = "active" | "history";

export default function MyTicketsPage() {
  const router = useRouter();
  const { user, pass, walletBalance, loading: sessionLoading } = useStudentSession();
  const [tab, setTab] = useState<TicketTab>("active");

  const [tickets, setTickets] = useState<MyTicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");

  const [qrTicket, setQrTicket] = useState<MyTicketItem | null>(null);
  const [trackTicket, setTrackTicket] = useState<MyTicketItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<MyTicketItem | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "warn";
    text: string;
  } | null>(null);

  const loadTickets = useCallback(async (targetTab: TicketTab, silent = false) => {
    if (!silent) setLoading(true);
    setPageError("");
    try {
      const res = await apiFetch<
        { reservations?: MyTicketItem[] } | MyTicketItem[]
      >(`/api/reservations/my?tab=${targetTab}`);
      const list = Array.isArray(res) ? res : (res.reservations ?? []);
      setTickets(list);
    } catch (err) {
      if (!silent) {
        setPageError(
          err instanceof Error
            ? err.message
            : "Không thể tải danh sách vé. Vui lòng thử lại.",
        );
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    void loadTickets(tab);
  }, [userId, tab, loadTickets]);

  // Quietly refresh active tickets every 5s when waiting to board (pauses when tab hidden or QR modal open)
  const hasWaitingToBoard =
    tab === "active" &&
    tickets.some((t) => t.status === "CONFIRMED" || t.status === "WAITLISTED");

  useEffect(() => {
    if (!userId || !hasWaitingToBoard || qrTicket) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void loadTickets("active", true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [userId, hasWaitingToBoard, qrTicket, loadTickets]);

  async function handlePayPending(ticket: MyTicketItem) {
    setPageError("");
    setFeedback(null);
    setPayingId(ticket.id);
    try {
      const res = await apiFetch<CheckoutResponse>(
        `/api/reservations/${ticket.id}/pay`,
        { method: "POST" },
      );

      saveCheckoutSession({
        orderCode: res.orderCode,
        purpose: "ticket",
        reservationId: ticket.id,
        ticketCode: ticket.ticketCode,
        routeLabel: `${ticket.tripInfo.origin} → ${ticket.tripInfo.destination}`,
        departureTime: ticket.tripInfo.departureTime,
        amount: res.amount,
        checkoutUrl: res.checkoutUrl,
        qrCode: res.qrCode,
        mockMode: res.mockMode,
        paymentExpiresAt: ticket.paymentExpiresAt ?? null,
        createdAt: new Date().toISOString(),
      });

      router.push(`/pass/checkout?orderCode=${res.orderCode}&purpose=ticket`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 410) {
        setFeedback({
          type: "warn",
          text: `Vé ${ticket.ticketCode} đã hết hạn giữ chỗ 10 phút. Vui lòng đặt lại chuyến mới.`,
        });
        await loadTickets(tab);
      } else {
        setPageError(
          err instanceof Error
            ? err.message
            : "Không thể tạo giao dịch thanh toán.",
        );
      }
      setPayingId(null);
    }
  }

  if (sessionLoading || !user) {
    return <StudentPageSkeleton title="Đang tải danh sách vé..." />;
  }

  // Order active tickets: BOARDED / PENDING_PAYMENT first, then CONFIRMED, then WAITLISTED
  const orderedTickets =
    tab === "active"
      ? [...tickets].sort((a, b) => {
          const rank = (s: MyTicketItem["status"]) => {
            if (s === "BOARDED") return 0;
            if (s === "PENDING_PAYMENT") return 1;
            if (s === "CONFIRMED") return 2;
            return 3;
          };
          return rank(a.status) - rank(b.status);
        })
      : tickets;

  const activeLiveTicket =
    tab === "active"
      ? (orderedTickets.find((t) => t.status === "BOARDED") ??
        orderedTickets.find((t) => t.status === "CONFIRMED") ??
        null)
      : null;

  return (
    <StudentShell
      user={user}
      passInfo={pass}
      walletBalance={walletBalance}
      breadcrumb="Vé của tôi"
      title="Vé điện tử F-BUS"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <StrikeAppealBanner user={user} />

        {pageError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{pageError}</span>
            </div>
            <button
              type="button"
              onClick={() => void loadTickets(tab)}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thử lại</span>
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
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-slate-900/5"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Header & Tabs */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
              Danh sách vé
            </h2>
            <span className="rounded-full bg-orange-50 px-3 py-1 font-mono text-xs font-bold text-[#F37021]">
              {tickets.length} vé
            </span>
          </div>

          <div
            role="tablist"
            aria-label="Phân loại vé"
            className="grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 font-[family-name:var(--font-ui)] text-xs font-semibold sm:inline-flex"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "active"}
              onClick={() => setTab("active")}
              className={`min-h-11 rounded-lg px-4 py-2 transition ${
                tab === "active"
                  ? "bg-[#0F172A] text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]"
              }`}
            >
              Đang hoạt động
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "history"}
              onClick={() => setTab("history")}
              className={`min-h-11 rounded-lg px-4 py-2 transition ${
                tab === "history"
                  ? "bg-[#0F172A] text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]"
              }`}
            >
              Lịch sử chuyến
            </button>
          </div>
        </div>

        {/* Pinned live 3D panel for active BOARDED ride or upcoming CONFIRMED waiting ticket */}
        {!loading && activeLiveTicket && (
          <ActiveRide3DPanel
            ticket={activeLiveTicket}
            onOpenQr={setQrTicket}
            onOpenFullScreen={setTrackTicket}
          />
        )}

        {/* Ticket List */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <TicketCardSkeleton key={i} />
            ))}
          </div>
        ) : orderedTickets.length === 0 ? (
          <div className="fbus-card rounded-3xl p-10 text-center">
            <Ticket className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
            <p className="mt-3 font-display text-base font-bold text-[#0F172A]">
              {tab === "active"
                ? "Bạn chưa có vé nào đang hoạt động"
                : "Chưa có lịch sử chuyến đi"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {tab === "active"
                ? "Tra lịch chạy hôm nay để đặt chỗ hoặc đăng ký hàng chờ."
                : "Các vé đã hủy, vắng mặt hoặc hết hạn sẽ được lưu tại đây."}
            </p>
            {tab === "active" && (
              <Link
                href="/trips"
                className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-[#F37021] px-5 font-[family-name:var(--font-ui)] text-sm font-bold text-white transition hover:bg-[#DC5F14]"
              >
                <span>Tra chuyến ngay</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {orderedTickets.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                tab={tab}
                payingId={payingId}
                onOpenQr={setQrTicket}
                onOpenCancel={setCancelTarget}
                onPayPending={handlePayPending}
                onTrackBus={setTrackTicket}
              />
            ))}
          </div>
        )}
      </div>

      <BoardingPassModal
        ticket={qrTicket}
        user={user}
        onClose={() => setQrTicket(null)}
        onBoardedDetected={(updated) => {
          setTickets((prev) =>
            prev.map((item) => (item.id === updated.id ? updated : item)),
          );
          setFeedback({
            type: "ok",
            text: `Điểm danh lên xe thành công (${updated.ticketCode})! Bản đồ 3D theo đuôi xe đã sẵn sàng.`,
          });
        }}
      />

      <TrackBusModal
        ticket={trackTicket}
        onClose={() => setTrackTicket(null)}
      />

      <CancelTicketModal
        ticket={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onCancelled={async (fb) => {
          setFeedback(fb);
          await loadTickets(tab);
        }}
      />
    </StudentShell>
  );
}
