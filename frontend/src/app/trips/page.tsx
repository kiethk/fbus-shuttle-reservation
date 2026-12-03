"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Box,
  Bus,
  List,
  Map as MapIcon,
  Radio,
  RefreshCw,
} from "lucide-react";
import { StudentShell } from "@/components/layout/StudentShell";
import { DynamicFbusMap } from "@/components/map/DynamicFbusMap";
import { GpsBusEmbedFrame } from "@/components/map/GpsBusEmbedFrame";
import { StrikeAppealBanner } from "@/components/notifications/StrikeAppealBanner";
import {
  BookTripModal,
  type BookTripSegment,
} from "@/components/trips/BookTripModal";
import {
  RouteFinderPanel,
  type DirectionFilter,
  type PinTarget,
} from "@/components/trips/RouteFinderPanel";
import { TripCard } from "@/components/trips/TripCard";
import {
  StudentPageSkeleton,
  TripCardSkeleton,
} from "@/components/ui/Skeleton";
import { useStudentSession } from "@/hooks/useStudentSession";
import { ApiError, apiFetch, sessionCache } from "@/lib/api";
import { saveCheckoutSession } from "@/lib/checkoutStorage";
import { formatTimeVN, todayIsoVN } from "@/lib/format";
import type {
  CheckoutResponse,
  LiveFleetTripItem,
  LocationItem,
  MyTicketItem,
  RoutingOptionItem,
  TripItem,
} from "@/types/student";

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function matchLocationFromEmbed(
  locations: readonly LocationItem[],
  query: { locationId?: string; name?: string; lat?: number; lng?: number },
): LocationItem | null {
  if (query.locationId) {
    const byId = locations.find((l) => l.id === query.locationId);
    if (byId) return byId;
  }
  const normName = query.name?.trim().toLowerCase() ?? "";
  if (normName) {
    const exact = locations.find(
      (l) => l.name.trim().toLowerCase() === normName,
    );
    if (exact) return exact;
    const partial = locations.find((l) => {
      const candidate = l.name.trim().toLowerCase();
      return candidate.includes(normName) || normName.includes(candidate);
    });
    if (partial) return partial;
  }
  if (typeof query.lat === "number" && typeof query.lng === "number") {
    let best: LocationItem | null = null;
    let bestDist = 0.6; // within 600m
    for (const loc of locations) {
      if (loc.lat == null || loc.lng == null) continue;
      const dist = haversineKm(query.lat, query.lng, loc.lat, loc.lng);
      if (dist < bestDist) {
        bestDist = dist;
        best = loc;
      }
    }
    if (best) return best;
  }
  return null;
}

export default function TripsPage() {
  const router = useRouter();
  const {
    user,
    pass,
    walletBalance,
    loading: sessionLoading,
  } = useStudentSession();

  const [date, setDate] = useState(todayIsoVN);
  const [originId, setOriginId] = useState("");
  const [externalDestId, setExternalDestId] = useState("");
  const [mapStopTrigger, setMapStopTrigger] = useState(0);
  const [directionFilter, setDirectionFilter] =
    useState<DirectionFilter>("ALL");
  const [minTimeFilter, setMinTimeFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 8;
  const [locations, setLocations] = useState<LocationItem[]>(
    () => (sessionCache.locations as LocationItem[] | null) ?? [],
  );
  const [trips, setTrips] = useState<TripItem[]>([]);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [pageError, setPageError] = useState("");
  const [selectedTrip, setSelectedTrip] = useState<TripItem | null>(null);
  const [selectedSegment, setSelectedSegment] =
    useState<BookTripSegment | null>(null);
  const [payingTripId, setPayingTripId] = useState<string | null>(null);
  const [liveTrips, setLiveTrips] = useState<LiveFleetTripItem[]>([]);
  const [selectedOption, setSelectedOption] =
    useState<RoutingOptionItem | null>(null);
  const [previewTripId, setPreviewTripId] = useState<string | null>(null);
  const [userPin, setUserPin] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [destPin, setDestPin] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [pinTarget, setPinTarget] = useState<PinTarget>(null);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");
  const [mapPanelMode, setMapPanelMode] = useState<"route" | "live3d">("route");
  const [live3dScope, setLive3dScope] = useState<"focus" | "all">("focus");
  const [activeBookedTickets, setActiveBookedTickets] = useState<
    MyTicketItem[]
  >([]);

  useEffect(() => {
    if (pinTarget) {
      setMapPanelMode("route");
    }
  }, [pinTarget]);

  const handleSelectOption = useCallback((opt: RoutingOptionItem | null) => {
    setPreviewTripId(null);
    setSelectedOption(opt);
  }, []);

  const fetchLiveFleet = useCallback(async () => {
    try {
      const res = await apiFetch<{ trips?: LiveFleetTripItem[] }>(
        "/api/trips/live",
      );
      setLiveTrips(res.trips ?? []);
    } catch {
      // Non-fatal background polling
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    void fetchLiveFleet();
    const timer = window.setInterval(() => {
      void fetchLiveFleet();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [user, fetchLiveFleet]);

  function handleUseCurrentGps(target: "origin" | "destination") {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setPageError(
        "Trình duyệt không hỗ trợ định vị GPS. Hãy dùng nút 'Đặt ghim'.",
      );
      return;
    }
    setPageError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        };
        if (target === "destination") {
          setDestPin(coords);
        } else {
          setUserPin(coords);
        }
        setPinTarget(null);
      },
      (err) => {
        if (err.code === 1) {
          setPageError(
            "Trình duyệt đang chặn quyền Vị trí (Location). Hãy bấm icon bên trái thanh địa chỉ → Cho phép Vị trí, hoặc dùng 'Đặt ghim'.",
          );
        } else if (err.code === 2) {
          setPageError(
            "Windows chưa bật dịch vụ Vị trí (Settings → Privacy & security → Location) hoặc không định vị được Wi-Fi. Bạn có thể dùng 'Đặt ghim'.",
          );
        } else {
          setPageError(
            "Định vị GPS quá thời gian chờ. Hãy thử lại hoặc bấm 'Đặt ghim' trên bản đồ.",
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
    );
  }

  const fetchLocations = useCallback(async () => {
    try {
      const res = await apiFetch<
        { locations?: LocationItem[] } | LocationItem[]
      >("/api/locations");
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
          apiFetch<{ trips?: TripItem[] } | TripItem[]>(
            `/api/trips?${qs.toString()}`,
          ),
          apiFetch<{ reservations?: MyTicketItem[] } | MyTicketItem[]>(
            "/api/reservations/my?tab=active",
          ).catch(() => ({ reservations: [] as MyTicketItem[] })),
        ]);

        const rawTrips = Array.isArray(tripsRes)
          ? tripsRes
          : (tripsRes.trips ?? []);
        const activeTickets = Array.isArray(activeRes)
          ? activeRes
          : (activeRes.reservations ?? []);

        const bookedForLive = activeTickets.filter(
          (t) => t.status === "CONFIRMED" || t.status === "BOARDED",
        );
        bookedForLive.sort((a, b) => {
          if (a.status === "BOARDED" && b.status !== "BOARDED") return -1;
          if (b.status === "BOARDED" && a.status !== "BOARDED") return 1;
          return (
            Date.parse(a.tripInfo.departureTime) -
            Date.parse(b.tripInfo.departureTime)
          );
        });
        setActiveBookedTickets(bookedForLive);

        const activeByTripId = new Map<string, MyTicketItem>();
        for (const ticket of activeTickets) {
          if (ticket.tripInfo?.id) {
            activeByTripId.set(ticket.tripInfo.id, ticket);
          }
        }

        const mergedTrips = rawTrips.map((trip) => {
          const activeTicket = activeByTripId.get(trip.id);
          if (!activeTicket) return trip;
          if (
            !trip.myReservation &&
            activeTicket.status === "PENDING_PAYMENT"
          ) {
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
    // Fetch all open trips for the date so intermediate-stop routes (e.g. Ngã tư MK on FB-06) are never hidden;
    // rankedTrips sorts matching & closest trips to the very top.
    void fetchTrips(date, "");
  }, [userId, date, fetchTrips]);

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
            : "Không thể khởi tạo thanh toán cho vé lượt.",
        );
      }
      setPayingTripId(null);
    }
  }

  if (sessionLoading || !user) {
    return <StudentPageSkeleton title="Đang tải danh sách chuyến xe..." />;
  }

  const filteredTrips = trips.filter((t) => {
    const destIsCampus =
      t.destination.kind === "CAMPUS" ||
      t.destination.name.toLowerCase().includes("fptu");
    const originIsCampus =
      t.origin.kind === "CAMPUS" ||
      t.origin.name.toLowerCase().includes("fptu");

    if (directionFilter === "TO_CAMPUS" && !destIsCampus) return false;
    if (directionFilter === "FROM_CAMPUS" && !originIsCampus) return false;
    if (minTimeFilter && formatTimeVN(t.departureTime) < minTimeFilter)
      return false;
    return true;
  });

  const liveByTripId = new Map<string, LiveFleetTripItem>();
  for (const lt of liveTrips) {
    liveByTripId.set(lt.tripId, lt);
  }
  const suggestedTripIds = new Set(
    (selectedOption?.legs ?? [])
      .map((l) => l.tripId)
      .filter((id): id is string => Boolean(id)),
  );
  const previewTrip = previewTripId
    ? (liveByTripId.get(previewTripId) ?? null)
    : null;

  const rankedTrips = filteredTrips
    .map((trip) => {
      const live = liveByTripId.get(trip.id);
      const stops = live?.stops ?? [];
      const isSuggested = suggestedTripIds.has(trip.id);

      let nearestDistKm = Number.POSITIVE_INFINITY;
      let nearestStopName: string | null = null;
      if (userPin) {
        if (stops.length > 0) {
          for (const s of stops.slice(0, -1)) {
            if (s.lat != null && s.lng != null) {
              const d = haversineKm(userPin.lat, userPin.lng, s.lat, s.lng);
              if (d < nearestDistKm) {
                nearestDistKm = d;
                nearestStopName = s.name;
              }
            }
          }
        } else if (trip.origin.lat != null && trip.origin.lng != null) {
          nearestDistKm = haversineKm(
            userPin.lat,
            userPin.lng,
            trip.origin.lat,
            trip.origin.lng,
          );
          nearestStopName = trip.origin.name;
        }
      }

      const passesSelectedOrigin = Boolean(
        originId &&
        (trip.origin.id === originId ||
          stops.slice(0, -1).some((s) => s.locationId === originId)),
      );

      let rankScore = 1000;
      let matchBadge: string | null = null;

      if (isSuggested) {
        rankScore = 0;
        matchBadge =
          nearestDistKm < 10
            ? `Phù hợp nhất · cách ~${nearestDistKm.toFixed(1)} km`
            : "Phù hợp nhất theo lộ trình";
      } else if (passesSelectedOrigin) {
        rankScore = 10;
        matchBadge =
          nearestDistKm < 10
            ? `Đi qua trạm đã chọn · cách ~${nearestDistKm.toFixed(1)} km`
            : "Đi qua trạm đã chọn";
      } else if (userPin && nearestDistKm <= 5) {
        rankScore = 20 + nearestDistKm;
        matchBadge = nearestStopName
          ? `Gần bạn nhất (${nearestStopName} · ~${nearestDistKm.toFixed(1)} km)`
          : `Cách bạn ~${nearestDistKm.toFixed(1)} km`;
      } else if (userPin && Number.isFinite(nearestDistKm)) {
        rankScore = 100 + nearestDistKm;
      }

      return { trip, rankScore, matchBadge };
    })
    .sort((a, b) => {
      if (a.rankScore !== b.rankScore) return a.rankScore - b.rankScore;
      return (
        new Date(a.trip.departureTime).getTime() -
        new Date(b.trip.departureTime).getTime()
      );
    });

  const totalPages = Math.max(1, Math.ceil(rankedTrips.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTrips = rankedTrips.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  return (
    <StudentShell
      user={user}
      passInfo={pass}
      walletBalance={walletBalance}
      breadcrumb="Tra chuyến & Đặt chỗ"
      title="Tra chuyến xe buýt F-BUS"
    >
      <div className="mx-auto max-w-7xl space-y-6">
        <StrikeAppealBanner user={user} />

        {pageError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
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

        {/* 2-Column Unified Transit Search + Locked-Bounds Live Leaflet Map */}
        <div className="grid gap-4 sm:gap-6 xl:grid-cols-[1.08fr_0.92fr]">
          <div className="space-y-4 sm:space-y-6">
            <RouteFinderPanel
              locations={locations}
              date={date}
              originId={originId}
              externalDestId={externalDestId}
              mapStopTrigger={mapStopTrigger}
              userPin={userPin}
              destPin={destPin}
              pinTarget={pinTarget}
              selectedOption={selectedOption}
              onDateChange={setDate}
              onOriginChange={setOriginId}
              onStartPinMode={(target) => {
                setPinTarget(target);
                setMobileView("map");
              }}
              onUseCurrentGps={handleUseCurrentGps}
              onClearPin={(target) => {
                if (target === "destination") setDestPin(null);
                else setUserPin(null);
                if (pinTarget === target) setPinTarget(null);
              }}
              onSwapPins={() => {
                const prevUser = userPin;
                setUserPin(destPin);
                setDestPin(prevUser);
              }}
              onSelectOption={handleSelectOption}
              onRequestBookLeg={(leg) => {
                if (!leg.tripId) return;
                const existingTrip = trips.find((t) => t.id === leg.tripId);
                const fallbackTrip: TripItem = existingTrip ?? {
                  id: leg.tripId,
                  origin: {
                    id: leg.fromLocationId ?? "",
                    name: leg.fromName,
                    kind: "PICKUP_POINT",
                  },
                  destination: {
                    id: leg.toLocationId ?? "",
                    name: leg.toName,
                    kind: "CAMPUS",
                  },
                  departureTime: leg.departureTime ?? new Date().toISOString(),
                  capacity: leg.vehicleCapacity ?? 45,
                  confirmedCount: 0,
                  availableSeats: leg.vehicleCapacity ?? 45,
                  waitlistCount: 0,
                  status: "OPEN",
                  myReservation: null,
                };
                setSelectedSegment({
                  fromName: leg.fromName,
                  toName: leg.toName,
                  boardingStopOrder: leg.boardingStopOrder,
                  alightingStopOrder: leg.alightingStopOrder,
                  departureTime: leg.departureTime,
                  vehicleCode: leg.vehicleCode,
                });
                setSelectedTrip(fallbackTrip);
              }}
              onSearchTrips={async ({
                date: targetDate,
                departureTime: targetTime,
                direction,
              }) => {
                setDirectionFilter(direction);
                setMinTimeFilter(targetTime);
                setCurrentPage(1);
                await fetchTrips(targetDate, "", false);
              }}
            />

            {/* Mobile-only (< xl) segmented switcher: Danh sách chuyến | Bản đồ tuyến */}
            <div
              role="tablist"
              aria-label="Chế độ xem trên di động"
              className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 xl:hidden"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === "list"}
                onClick={() => setMobileView("list")}
                className={`inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl text-xs font-bold transition ${
                  mobileView === "list"
                    ? "bg-[#0F172A] text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <List className="h-4 w-4" aria-hidden="true" />
                <span>Danh sách ({filteredTrips.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileView === "map"}
                onClick={() => setMobileView("map")}
                className={`inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl text-xs font-bold transition ${
                  mobileView === "map"
                    ? "bg-[#0F172A] text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <MapIcon className="h-4 w-4" aria-hidden="true" />
                <span>Bản đồ tuyến</span>
                {(previewTrip || selectedOption || pinTarget) && (
                  <span
                    className={`h-2 w-2 rounded-full ${
                      mobileView === "map" ? "bg-[#EA580C]" : "bg-[#2563EB]"
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>

            <div
              className={
                mobileView === "map" ? "hidden space-y-4 xl:block" : "space-y-4"
              }
            >
              <div className="space-y-2.5">
                <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-end">
                  <div>
                    <h2 className="font-display text-lg font-extrabold tracking-tight text-[#0F172A] sm:text-xl">
                      Lịch chạy xe buýt F-BUS
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {filteredTrips.length} chuyến phù hợp
                      {minTimeFilter ? ` | Từ ${minTimeFilter} trở đi` : ""}
                    </p>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Lọc theo chiều đi"
                    className="grid w-full grid-cols-3 rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold sm:inline-flex sm:w-auto sm:shrink-0"
                  >
                    {(
                      [
                        { id: "ALL", label: "Tất cả" },
                        { id: "TO_CAMPUS", label: "Vào FPTU" },
                        { id: "FROM_CAMPUS", label: "Từ FPTU về" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        role="tab"
                        aria-selected={directionFilter === opt.id}
                        onClick={() => {
                          setDirectionFilter(opt.id);
                          setCurrentPage(1);
                        }}
                        className={`min-h-9 cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 transition sm:min-h-8 ${
                          directionFilter === opt.id
                            ? "bg-[#0F172A] text-white"
                            : "text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {loadingTrips ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <TripCardSkeleton key={i} />
                  ))}
                </div>
              ) : filteredTrips.length === 0 ? (
                <div className="fbus-card rounded-3xl p-10 text-center">
                  <Bus
                    className="mx-auto h-10 w-10 text-slate-300"
                    aria-hidden="true"
                  />
                  <p className="mt-3 font-display text-base font-bold text-[#0F172A]">
                    Chưa có chuyến mở đăng ký phù hợp bộ lọc
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Thử chuyển sang mục &ldquo;Tất cả&rdquo; hoặc chọn ngày /
                    giờ đi khác.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {paginatedTrips.map(({ trip, matchBadge }) => (
                    <TripCard
                      key={trip.id}
                      trip={trip}
                      payingTripId={payingTripId}
                      disabled={Boolean(selectedTrip)}
                      matchBadge={matchBadge}
                      isPreviewed={
                        previewTripId
                          ? previewTripId === trip.id
                          : suggestedTripIds.has(trip.id)
                      }
                      onPreviewOnMap={
                        liveByTripId.has(trip.id)
                          ? () => {
                              const willOpen = previewTripId !== trip.id;
                              setPreviewTripId(willOpen ? trip.id : null);
                              if (
                                willOpen &&
                                typeof window !== "undefined" &&
                                window.innerWidth < 1280
                              ) {
                                setMobileView("map");
                                window.scrollTo({ top: 0, behavior: "smooth" });
                              }
                            }
                          : undefined
                      }
                      onBook={(t) => {
                        setSelectedSegment(null);
                        setSelectedTrip(t);
                      }}
                      onPayPending={handlePayPending}
                    />
                  ))}

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-2">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() =>
                          setCurrentPage((p) => Math.max(1, p - 1))
                        }
                        className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9"
                      >
                        ← Trang trước
                      </button>

                      <span className="font-mono text-xs font-semibold text-slate-600">
                        Trang {safePage} / {totalPages}
                      </span>

                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() =>
                          setCurrentPage((p) => Math.min(totalPages, p + 1))
                        }
                        className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:h-9"
                      >
                        Trang sau →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <aside
            className={`${
              mobileView === "list" ? "hidden xl:block" : "block"
            } xl:sticky xl:top-6 xl:self-start space-y-3`}
          >
            <div className="fbus-card rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-sm font-extrabold text-[#0F172A]">
                    Bản đồ tuyến &amp; vị trí xe F-BUS trực tuyến
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {mapPanelMode === "live3d"
                      ? previewTrip
                        ? `Đang theo dõi 3D Xe ${previewTrip.vehicleCode} · Bấm "Tìm đường" để chọn trạm hoặc đặt ghim`
                        : "Xem vị trí toàn đoàn xe chạy 3D theo thời gian thực"
                      : pinTarget === "destination"
                        ? "Đang chọn ghim ĐIỂM ĐẾN — bấm vào vị trí bất kỳ trên bản đồ"
                        : pinTarget === "origin"
                          ? "Đang chọn ghim ĐIỂM XUẤT PHÁT — bấm vào vị trí bất kỳ trên bản đồ"
                          : "Bấm vào chấm trạm trên tuyến để đổi trạm lên · Bấm thẻ chuyến để xem cả tuyến"}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {liveTrips.some((t) => t.hasLiveTelemetry) && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                      <Radio
                        className="h-3 w-3 shrink-0 animate-pulse"
                        aria-hidden="true"
                      />
                      {liveTrips.filter((t) => t.hasLiveTelemetry).length} xe
                      chạy
                    </span>
                  )}

                  <div
                    role="tablist"
                    aria-label="Chế độ hiển thị bản đồ"
                    className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mapPanelMode === "route"}
                      onClick={() => setMapPanelMode("route")}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                        mapPanelMode === "route"
                          ? "bg-[#0F172A] text-white shadow-xs"
                          : "text-slate-600 hover:text-[#0F172A]"
                      }`}
                    >
                      <MapIcon className="h-3 w-3" aria-hidden="true" />
                      <span>Tìm đường</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mapPanelMode === "live3d"}
                      onClick={() => {
                        setPinTarget(null);
                        setMapPanelMode("live3d");
                      }}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                        mapPanelMode === "live3d"
                          ? "bg-[#F37021] text-white shadow-xs"
                          : "text-slate-600 hover:text-[#0F172A]"
                      }`}
                    >
                      <Box className="h-3 w-3" aria-hidden="true" />
                      <span>Live</span>
                    </button>
                  </div>
                </div>
              </div>

              {mapPanelMode === "live3d" ? (
                (() => {
                  const primaryBooked = activeBookedTickets[0] ?? null;
                  const selectedFbusLeg =
                    selectedOption?.legs.find(
                      (leg) =>
                        leg.mode === "FBUS" && (leg.tripId || leg.vehicleCode),
                    ) ?? null;

                  const hasFocusTarget = Boolean(
                    previewTrip || selectedOption || primaryBooked,
                  );
                  const useFocus = live3dScope === "focus" && hasFocusTarget;

                  // Only hard-filter the iframe URL when explicitly previewing a single trip or tracking a booked ticket;
                  // when browsing Dijkstra suggestions (Nhanh nhất / Rẻ nhất), keep all routes interactive in 3D and focus via postMessage with 0 reload flicker!
                  const hardFilterByTrip =
                    useFocus &&
                    (Boolean(previewTrip) ||
                      (!selectedOption && Boolean(primaryBooked)));
                  const embedTripId = !hardFilterByTrip
                    ? null
                    : previewTrip
                      ? previewTrip.tripId
                      : primaryBooked
                        ? primaryBooked.tripInfo.id
                        : null;
                  const embedVehicleCode = !hardFilterByTrip
                    ? null
                    : previewTrip
                      ? previewTrip.vehicleCode
                      : primaryBooked
                        ? (primaryBooked.tripInfo.vehicleCode ?? null)
                        : null;
                  const embedBoardStop = !useFocus
                    ? null
                    : previewTrip
                      ? null
                      : selectedFbusLeg
                        ? selectedFbusLeg.boardingStopOrder
                        : primaryBooked
                          ? (primaryBooked.boardingStopOrder ?? null)
                          : null;
                  const embedAlightStop = !useFocus
                    ? null
                    : previewTrip
                      ? null
                      : selectedFbusLeg
                        ? selectedFbusLeg.alightingStopOrder
                        : primaryBooked
                          ? (primaryBooked.alightingStopOrder ?? null)
                          : null;
                  const embedTicketStatus = !hardFilterByTrip
                    ? null
                    : !previewTrip && primaryBooked
                      ? primaryBooked.status
                      : null;

                  const focusLabel = previewTrip
                    ? `Chuyến đang xem (Xe ${previewTrip.vehicleCode})`
                    : selectedOption
                      ? `${selectedOption.label}${selectedFbusLeg?.vehicleCode ? ` · Xe ${selectedFbusLeg.vehicleCode}` : ""}`
                      : primaryBooked
                        ? `Chuyến đã đặt${primaryBooked.tripInfo.vehicleCode ? ` · Xe ${primaryBooked.tripInfo.vehicleCode}` : ""}${primaryBooked.status === "BOARDED" ? " · Đã lên xe" : ""}`
                        : null;

                  return (
                    <div className="space-y-2.5">
                      {hasFocusTarget && focusLabel && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px]">
                          <span className="truncate font-semibold text-slate-700">
                            {useFocus
                              ? focusLabel
                              : "Đang hiển thị toàn bộ đoàn xe"}
                          </span>
                          <div className="inline-flex shrink-0 rounded-lg border border-slate-200 bg-white p-0.5 font-bold">
                            <button
                              type="button"
                              onClick={() => setLive3dScope("focus")}
                              className={`cursor-pointer rounded-md px-2 py-1 transition ${
                                useFocus
                                  ? "bg-[#F37021] text-white"
                                  : "text-slate-600 hover:text-[#0F172A]"
                              }`}
                            >
                              {selectedOption
                                ? "Tuyến đang tìm"
                                : previewTrip
                                  ? "Chuyến đang xem"
                                  : "Chuyến đã đặt"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setLive3dScope("all")}
                              className={`cursor-pointer rounded-md px-2 py-1 transition ${
                                !useFocus
                                  ? "bg-[#0F172A] text-white"
                                  : "text-slate-600 hover:text-[#0F172A]"
                              }`}
                            >
                              Toàn đoàn xe
                            </button>
                          </div>
                        </div>
                      )}

                      <GpsBusEmbedFrame
                        tripId={embedTripId}
                        vehicleCode={embedVehicleCode}
                        focusTripId={
                          useFocus && !previewTrip
                            ? (selectedFbusLeg?.tripId ?? null)
                            : null
                        }
                        focusVehicleCode={
                          useFocus && !previewTrip
                            ? (selectedFbusLeg?.vehicleCode ?? null)
                            : null
                        }
                        boardStop={embedBoardStop}
                        alightStop={embedAlightStop}
                        ticketStatus={embedTicketStatus}
                        syncedOption={
                          useFocus && !previewTrip ? selectedOption : null
                        }
                        source="live"
                        theme="light"
                        view="3d"
                        follow={Boolean(
                          hardFilterByTrip && (embedTripId || embedVehicleCode),
                        )}
                        heightClass="h-[62vh] min-h-[380px] max-h-[540px] xl:h-[540px]"
                        onSelectStopFromEmbed={(stop) => {
                          const matched = matchLocationFromEmbed(
                            locations,
                            stop,
                          );
                          if (!matched) return;
                          setPreviewTripId(null);
                          setUserPin(null);
                          setExternalDestId("");
                          setOriginId(matched.id);
                          setMapStopTrigger((c) => c + 1);
                          setLive3dScope("focus");
                        }}
                        onSelectRouteFromEmbed={(route) => {
                          const originLoc = matchLocationFromEmbed(locations, {
                            name: route.originName,
                            lat: route.originLat,
                            lng: route.originLng,
                          });
                          const destLoc = matchLocationFromEmbed(locations, {
                            name: route.destName,
                            lat: route.destLat,
                            lng: route.destLng,
                          });
                          if (!originLoc) return;
                          setPreviewTripId(null);
                          setUserPin(null);
                          setDestPin(null);
                          setExternalDestId(
                            destLoc && destLoc.id !== originLoc.id
                              ? destLoc.id
                              : "",
                          );
                          setOriginId(originLoc.id);
                          setMapStopTrigger((c) => c + 1);
                          setLive3dScope("focus");
                        }}
                      />
                    </div>
                  );
                })()
              ) : (
                <DynamicFbusMap
                  locations={locations}
                  liveTrips={liveTrips}
                  selectedOption={selectedOption}
                  previewTrip={previewTrip}
                  userPin={userPin}
                  destPin={destPin}
                  pinSelectMode={Boolean(pinTarget)}
                  onMapClickPin={(lat, lng) => {
                    setPreviewTripId(null);
                    if (pinTarget === "destination") {
                      setDestPin({ lat, lng });
                    } else {
                      setOriginId("");
                      setUserPin({ lat, lng });
                    }
                    setPinTarget(null);
                    setMobileView("list");
                  }}
                  onDragOriginPin={(lat, lng) => {
                    setPreviewTripId(null);
                    setOriginId("");
                    setUserPin({ lat, lng });
                  }}
                  onDragDestPin={(lat, lng) => {
                    setPreviewTripId(null);
                    setDestPin({ lat, lng });
                  }}
                  onSelectStopFromMap={(locId) => {
                    const previewLastStop =
                      previewTrip?.stops?.[previewTrip.stops.length - 1];
                    if (
                      previewLastStop &&
                      previewLastStop.locationId !== locId
                    ) {
                      setExternalDestId(previewLastStop.locationId);
                    } else {
                      setExternalDestId("");
                    }
                    setPreviewTripId(null);
                    setOriginId(locId);
                    setMapStopTrigger((c) => c + 1);
                    setMobileView("list");
                  }}
                  heightClass="h-[62vh] min-h-[380px] max-h-[540px] xl:h-[540px]"
                />
              )}
            </div>
          </aside>
        </div>
      </div>

      <BookTripModal
        trip={selectedTrip}
        segment={selectedSegment}
        passInfo={pass}
        walletBalance={walletBalance}
        onClose={() => {
          setSelectedTrip(null);
          setSelectedSegment(null);
        }}
        onBooked={() => fetchTrips(date, "", true)}
      />
    </StudentShell>
  );
}
