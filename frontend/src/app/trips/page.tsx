"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Bus, RefreshCw } from "lucide-react";
import { StudentShell } from "@/components/layout/StudentShell";
import { StrikeAppealBanner } from "@/components/notifications/StrikeAppealBanner";
import { BookTripModal } from "@/components/trips/BookTripModal";
import { TripCard } from "@/components/trips/TripCard";
import { TimePeriod, TripFilterBar } from "@/components/trips/TripFilterBar";
import { StudentPageSkeleton, TripCardSkeleton } from "@/components/ui/Skeleton";
import { useStudentSession } from "@/hooks/useStudentSession";
import { ApiError, apiFetch, sessionCache } from "@/lib/api";
import { saveCheckoutSession } from "@/lib/checkoutStorage";
import { todayIsoVN, VN_TIMEZONE } from "@/lib/format";
import type {
  CheckoutResponse,
  LocationItem,
  MyTicketItem,
  TripItem,
} from "@/types/student";

function getHourVN(iso: string): number {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: VN_TIMEZONE,
    hour: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
  return Number.parseInt(hourStr, 10) || 0;
}

export default function TripsPage() {
  const router = useRouter();
  const { user, pass, walletBalance, loading: sessionLoading } = useStudentSession();

  const [date, setDate] = useState(todayIsoVN);
  const [originId, setOriginId] = useState("");
  const [period, setPeriod] = useState<TimePeriod>("ALL");
  const [locations, setLocations] = useState<LocationItem[]>(
    () => (sessionCache.locations as LocationItem[] | null) ?? [],
  );
  const [trips, setTrips] = useState<TripItem[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [pageError, setPageError] = useState("");
  const [selectedTrip, setSelectedTrip] = useState<TripItem | null>(null);
  const [payingTripId, setPayingTripId] = useState<string | null>(null);

  const fetchLocations = useCallback(async () => {
    try {
      const res = await apiFetch<{ locations?: LocationItem[] } | LocationItem[]>(
        "/api/locations",
      );
      const list = Array.isArray(res) ? res : (res.locations ?? []);
      sessionCache.locations = list;
      setLocations(list);
    } catch {
      // Non-fatal: student can still search all pickup points
    }
  }, []);

  const fetchTrips = useCallback(
    async (
      targetDate: string,
      targetOrigin: string,
      silent = false,
    ): Promise<TripItem[]> => {
      if (!silent) setLoadingTrips(true);
      setPageError("");
      try {
        const qs = new URLSearchParams({ date: targetDate });
        if (targetOrigin) qs.set("origin_id", targetOrigin);

        // ponytail: BE TripSearchService.java omits PENDING_PAYMENT from ACTIVE_STATUSES/COUNTED_STATUSES.
        // Overlay active reservations from /api/reservations/my?tab=active so F5 keeps holds & prevents 409 duplicates.
        const [tripsRes, activeRes] = await Promise.all([
          apiFetch<{ trips?: TripItem[] } | TripItem[]>(`/api/trips?${qs.toString()}`),
          apiFetch<{ reservations?: MyTicketItem[] } | MyTicketItem[]>(
            "/api/reservations/my?tab=active",
          ).catch(() => ({ reservations: [] as MyTicketItem[] })),
        ]);

        const rawTrips = Array.isArray(tripsRes) ? tripsRes : (tripsRes.trips ?? []);
        const activeTickets = Array.isArray(activeRes)
          ? activeRes
          : (activeRes.reservations ?? []);

        const activeByTripId = new Map<string, MyTicketItem>();
        for (const ticket of activeTickets) {
          if (ticket.tripInfo?.id) {
            activeByTripId.set(ticket.tripInfo.id, ticket);
          }
        }

        const mergedTrips = rawTrips.map((trip) => {
          const activeTicket = activeByTripId.get(trip.id);
          if (!activeTicket) return trip;
          if (!trip.myReservation && activeTicket.status === "PENDING_PAYMENT") {
            return {
              ...trip,
              myReservation: {
                id: activeTicket.id,
                status: activeTicket.status,
                ticketCode: activeTicket.ticketCode,
                waitlistPosition: activeTicket.waitlistPosition,
                paymentExpiresAt: activeTicket.paymentExpiresAt ?? null,
              },
            };
          }
          if (trip.myReservation && activeTicket.paymentExpiresAt) {
            return {
              ...trip,
              myReservation: {
                ...trip.myReservation,
                id: trip.myReservation.id ?? activeTicket.id,
                paymentExpiresAt: activeTicket.paymentExpiresAt,
              },
            };
          }
          return trip;
        });

        setTrips(mergedTrips);
        return mergedTrips;
      } catch (err) {
        setPageError(
          err instanceof Error
            ? err.message
            : "Không thể tải danh sách chuyến xe. Vui lòng thử lại.",
        );
        return [];
      } finally {
        setLoadingTrips(false);
      }
    },
    [],
  );

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    void fetchLocations();
  }, [userId, fetchLocations]);

  useEffect(() => {
    if (!userId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    void fetchTrips(date, originId);
  }, [userId, date, originId, fetchTrips]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    void fetchTrips(date, originId);
  }

  async function handlePayPending(trip: TripItem) {
    const reservation = trip.myReservation;
    if (!reservation?.id) {
      router.push("/my-tickets");
      return;
    }

    setPageError("");
    setPayingTripId(trip.id);
    try {
      const res = await apiFetch<CheckoutResponse>(
        `/api/reservations/${reservation.id}/pay`,
        { method: "POST" },
      );

      saveCheckoutSession({
        orderCode: res.orderCode,
        purpose: "ticket",
        reservationId: reservation.id,
        ticketCode: reservation.ticketCode,
        routeLabel: `${trip.origin.name} → ${trip.destination.name}`,
        departureTime: trip.departureTime,
        amount: res.amount,
        checkoutUrl: res.checkoutUrl,
        qrCode: res.qrCode,
        mockMode: res.mockMode,
        paymentExpiresAt: reservation.paymentExpiresAt ?? null,
        createdAt: new Date().toISOString(),
      });

      router.push(`/pass/checkout?orderCode=${res.orderCode}&purpose=ticket`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 410) {
        setPageError(
          `Vé ${reservation.ticketCode} đã hết hạn giữ chỗ thanh toán. Danh sách chuyến đã được làm mới.`,
        );
        await fetchTrips(date, originId, true);
      } else {
        setPageError(
          err instanceof Error
            ? err.message
            : "Không thể khởi tạo thanh toán PayOS cho vé lượt.",
        );
      }
      setPayingTripId(null);
    }
  }

  if (sessionLoading || !user) {
    return <StudentPageSkeleton title="Đang tải danh sách chuyến xe..." />;
  }

  const filteredTrips = trips.filter((t) => {
    if (period === "ALL") return true;
    const h = getHourVN(t.departureTime);
    return period === "MORNING" ? h < 12 : h >= 12;
  });

  return (
    <StudentShell
      user={user}
      passInfo={pass}
      walletBalance={walletBalance}
      breadcrumb="Tra chuyến & Đặt chỗ"
      title="Tra chuyến xe buýt F-BUS"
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
              onClick={() => void fetchTrips(date, originId)}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </div>
        )}

        <TripFilterBar
          date={date}
          originId={originId}
          period={period}
          locations={locations}
          loading={loadingTrips}
          tripCount={filteredTrips.length}
          onDateChange={setDate}
          onOriginChange={setOriginId}
          onPeriodChange={setPeriod}
          onSubmit={handleSearch}
        />

        {loadingTrips ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <TripCardSkeleton key={i} />
            ))}
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="fbus-card rounded-3xl p-10 text-center">
            <Bus className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
            <p className="mt-3 font-display text-base font-bold text-[#0F172A]">
              Chưa có chuyến mở đăng ký trong khung giờ này
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Thử chuyển sang mục &ldquo;Tất cả&rdquo; hoặc chọn ngày và điểm đón khác.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredTrips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                payingTripId={payingTripId}
                disabled={Boolean(selectedTrip)}
                onBook={setSelectedTrip}
                onPayPending={handlePayPending}
              />
            ))}
          </div>
        )}
      </div>

      <BookTripModal
        trip={selectedTrip}
        passInfo={pass}
        walletBalance={walletBalance}
        onClose={() => setSelectedTrip(null)}
        onBooked={() => fetchTrips(date, originId, true)}
      />
    </StudentShell>
  );
}
