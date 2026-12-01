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
  Calendar,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Loader2,
  MapPin,
  QrCode,
  Search,
  TicketPlus,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ModalDialog } from "@/components/ModalDialog";
import { BadgeStatus, StatusBadge } from "@/components/StatusBadge";
import { StrikeAppealBanner } from "@/components/StrikeAppealBanner";
import { apiFetch, AuthUser, sessionCache } from "@/lib/api";
import {
  DEMO_LOCATIONS,
  getDemoTrips,
  LocationItem,
  TripItem,
} from "@/lib/demoFallback";
import {
  buildDirectionsUrl,
  formatDateTimeVN,
  formatTimeVN,
  todayIsoVN,
  VN_TIMEZONE,
} from "@/lib/format";

type TimePeriod = "ALL" | "MORNING" | "AFTERNOON";

interface BookedResult {
  id: string;
  ticketCode: string;
  status: BadgeStatus;
  waitlistPosition: number | null;
  qrData: string;
  isDemo?: boolean;
}

function getHourVN(iso: string): number {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: VN_TIMEZONE,
    hour: "2-digit",
    hour12: false,
  }).format(new Date(iso));
  return Number.parseInt(hourStr, 10) || 0;
}

export default function TripsPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(() => sessionCache.user);

  const [date, setDate] = useState(todayIsoVN);
  const initialTripsKey = `${date}|`;
  const [originId, setOriginId] = useState("");
  const [period, setPeriod] = useState<TimePeriod>("ALL");
  const [locations, setLocations] = useState<LocationItem[]>(
    () => (sessionCache.locations as LocationItem[] | null) ?? [],
  );
  const [trips, setTrips] = useState<TripItem[]>(() =>
    sessionCache.trips?.key === initialTripsKey ? (sessionCache.trips.items as TripItem[]) : [],
  );
  const [loadingTrips, setLoadingTrips] = useState<boolean>(
    () => sessionCache.trips?.key !== initialTripsKey,
  );

  const [demoMode, setDemoMode] = useState<boolean>(() =>
    sessionCache.trips?.key === initialTripsKey ? sessionCache.trips.demoMode : false,
  );
  const [hideDemoNotice, setHideDemoNotice] = useState(false);
  const [pageError, setPageError] = useState("");

  // Booking modal state
  const [selectedTrip, setSelectedTrip] = useState<TripItem | null>(null);
  const [booking, setBooking] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookedResult, setBookedResult] = useState<BookedResult | null>(null);

  const fetchTrips = useCallback(
    async (targetDate: string, targetOrigin: string, silent = false) => {
      if (!silent) setLoadingTrips(true);
      setPageError("");
      const cacheKey = `${targetDate}|${targetOrigin}`;
      try {
        const qs = new URLSearchParams({ date: targetDate });
        if (targetOrigin) qs.set("origin_id", targetOrigin);
        const res = await apiFetch<{ trips?: TripItem[] } | TripItem[]>(
          `/api/trips?${qs.toString()}`,
        );
        const list = Array.isArray(res) ? res : (res.trips ?? []);
        sessionCache.trips = { key: cacheKey, items: list, demoMode: false };
        setTrips(list);
        setDemoMode(false);
      } catch {
        const demo = getDemoTrips().filter(
          (t) => !targetOrigin || t.origin.id === targetOrigin,
        );
        sessionCache.trips = { key: cacheKey, items: demo, demoMode: true };
        setTrips(demo);
        setDemoMode(true);
      } finally {
        setLoadingTrips(false);
      }
    },
    [],
  );

  const fetchLocations = useCallback(async () => {
    try {
      const res = await apiFetch<
        { locations?: LocationItem[] } | LocationItem[]
      >("/api/locations");
      const list = Array.isArray(res) ? res : (res.locations ?? []);
      sessionCache.locations = list;
      setLocations(list);
    } catch {
      sessionCache.locations = DEMO_LOCATIONS;
      setLocations(DEMO_LOCATIONS);
    }
  }, []);

  useEffect(() => {
    apiFetch<AuthUser>("/api/auth/me")
      .then(async (u) => {
        if (u.role !== "STUDENT") {
          router.replace(u.role === "ADMIN" ? "/admin" : "/coordinator");
          return;
        }
        sessionCache.user = u;
        setUser(u);
        const defaultDate = todayIsoVN();
        const hasWarmTrips = sessionCache.trips?.key === `${defaultDate}|`;
        await Promise.all([fetchLocations(), fetchTrips(defaultDate, "", hasWarmTrips)]);
      })
      .catch(() => router.replace("/login"));
  }, [router, fetchLocations, fetchTrips]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    fetchTrips(date, originId);
  }

  function openBookModal(trip: TripItem) {
    setSelectedTrip(trip);
    setBookingError("");
    setBookedResult(null);
  }

  function closeBookModal() {
    setSelectedTrip(null);
    setBookingError("");
    setBookedResult(null);
  }

  async function handleConfirmBook() {
    if (!selectedTrip) return;
    setBookingError("");
    setBooking(true);
    try {
      if (demoMode) {
        const isFull = selectedTrip.availableSeats <= 0;
        const code = `FBUS-${Math.floor(1000 + Math.random() * 9000)}`;
        const status: BadgeStatus = isFull ? "WAITLISTED" : "CONFIRMED";
        const waitlistPosition = isFull ? selectedTrip.waitlistCount + 1 : null;
        setBookedResult({
          id: `demo-${Date.now()}`,
          ticketCode: code,
          status,
          waitlistPosition,
          qrData: code,
          isDemo: true,
        });
        setTrips((prev) => {
          const next = prev.map((t) =>
            t.id === selectedTrip.id
              ? {
                  ...t,
                  availableSeats: isFull
                    ? 0
                    : Math.max(0, t.availableSeats - 1),
                  confirmedCount: isFull
                    ? t.confirmedCount
                    : t.confirmedCount + 1,
                  waitlistCount: isFull ? t.waitlistCount + 1 : t.waitlistCount,
                  myReservation: { status, ticketCode: code, waitlistPosition },
                }
              : t,
          );
          if (sessionCache.trips?.key === `${date}|${originId}`) {
            sessionCache.trips = { ...sessionCache.trips, items: next };
          }
          return next;
        });
        return;
      }

      const res = await apiFetch<{ reservation: BookedResult }>(
        "/api/reservations",
        {
          method: "POST",
          body: JSON.stringify({ tripId: selectedTrip.id }),
        },
      );
      setBookedResult(res.reservation);
      await fetchTrips(date, originId);
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : "Đặt chỗ thất bại");
    } finally {
      setBooking(false);
    }
  }

  if (!user) {
    return (
      <main className="fbus-ambient-bg flex min-h-screen items-center justify-center p-6">
        <div className="liquid-glass rounded-2xl px-6 py-4 text-sm font-medium text-slate-600">
          Đang tải danh sách chuyến xe...
        </div>
      </main>
    );
  }

  const filteredTrips = trips.filter((t) => {
    if (period === "ALL") return true;
    const h = getHourVN(t.departureTime);
    return period === "MORNING" ? h < 12 : h >= 12;
  });

  return (
    <AppShell
      user={user}
      breadcrumb="Tra chuyến hôm nay"
      title="Tuyến xe KTX ĐHQG <> FPTU Trống Đồng"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <StrikeAppealBanner user={user} />

        {demoMode && !hideDemoNotice && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900">
            <span>
              Đang hiển thị <strong>dữ liệu mẫu giao diện</strong> để bạn test
              UI (API <code className="font-mono">GET /api/trips</code> sẽ tự
              nối khi BE T-13 merge lên dev).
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

        {pageError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{pageError}</span>
          </div>
        )}

        {/* Floating Horizontal Liquid Glass Filter Bar */}
        <form
          onSubmit={handleSearch}
          className="liquid-glass flex flex-col gap-3 rounded-3xl p-4 sm:grid sm:grid-cols-2 lg:flex lg:flex-row lg:items-end"
        >
          <div className="lg:w-[196px] lg:shrink-0">
            <label
              htmlFor="trip-date"
              className="mb-1.5 block px-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase"
            >
              Ngày khởi hành
            </label>
            <div className="relative">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
              <input
                id="trip-date"
                type="date"
                required
                min={todayIsoVN()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="h-11 w-full rounded-2xl border border-white/80 bg-white/85 pr-3 pl-10 text-sm font-semibold text-slate-900 shadow-xs outline-none focus:border-[#F37021] focus:ring-2 focus:ring-[#F37021]/20"
              />
            </div>
          </div>

          <div className="lg:min-w-0 lg:flex-1">
            <label
              htmlFor="trip-origin"
              className="mb-1.5 block px-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase"
            >
              Trạm đón
            </label>
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#F37021]"
                aria-hidden="true"
              />
              <select
                id="trip-origin"
                value={originId}
                onChange={(e) => setOriginId(e.target.value)}
                className="h-11 w-full rounded-2xl border border-white/80 bg-white/85 pr-3 pl-10 text-sm font-semibold text-slate-900 shadow-xs outline-none focus:border-[#F37021] focus:ring-2 focus:ring-[#F37021]/20"
              >
                <option value="">Tất cả trạm KTX &amp; Thủ Đức</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:w-[210px] lg:shrink-0">
            <span className="mb-1.5 block px-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              Điểm đến
            </span>
            <div className="flex h-11 items-center gap-2 rounded-2xl border border-white/80 bg-white/70 px-3.5 text-sm font-semibold text-slate-800 shadow-xs">
              <GraduationCap
                className="h-4 w-4 shrink-0 text-[#F37021]"
                aria-hidden="true"
              />
              <span className="truncate">FPTU Campus</span>
            </div>
          </div>

          <div className="lg:shrink-0">
            <button
              type="submit"
              disabled={loadingTrips}
              className="inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-[#0F172A] px-5 text-sm font-semibold tracking-tight text-white shadow-[0_6px_16px_-4px_rgba(15,23,42,0.28)] transition hover:-translate-y-[0.5px] hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 lg:w-auto"
            >
              {loadingTrips ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#FB923C]" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4 shrink-0 text-[#FB923C]" aria-hidden="true" />
              )}
              <span>{loadingTrips ? "Đang tìm..." : "Tìm chuyến"}</span>
            </button>
          </div>
        </form>

        {/* Section Header & Time-of-Day Filter */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0F172A]">
              Chuyến xe trực tuyến hôm nay
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {filteredTrips.length} chuyến phục vụ sinh viên FPTU HCMC · Cập
              nhật theo thời gian thực
            </p>
          </div>

          <div className="liquid-glass inline-flex rounded-full p-1 text-xs font-semibold">
            {(
              [
                { id: "ALL", label: "Tất cả" },
                { id: "MORNING", label: "Sáng (06:00 - 11:30)" },
                { id: "AFTERNOON", label: "Chiều (12:00 - 18:30)" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`rounded-full px-3.5 py-1.5 transition ${
                  period === opt.id
                    ? "bg-orange-50 text-[#F37021] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Trip Cards */}
        {loadingTrips ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="liquid-glass h-32 animate-pulse rounded-3xl p-6"
              />
            ))}
          </div>
        ) : filteredTrips.length === 0 ? (
          <div className="liquid-glass rounded-3xl p-10 text-center">
            <Bus
              className="mx-auto h-9 w-9 text-slate-300"
              aria-hidden="true"
            />
            <p className="mt-3 font-display text-base font-bold text-slate-700">
              Chưa có chuyến mở đăng ký trong khung giờ này
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Thử chọn tab &ldquo;Tất cả&rdquo; hoặc đổi ngày/trạm đón khác.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredTrips.map((trip) => {
              const occupancyPct = Math.min(
                100,
                Math.round(
                  (trip.confirmedCount / Math.max(1, trip.capacity)) * 100,
                ),
              );
              const isFull = trip.availableSeats <= 0;
              const isLastSeat = trip.availableSeats === 1;
              const isBooked = Boolean(trip.myReservation);

              return (
                <article
                  key={trip.id}
                  className={`liquid-glass rounded-3xl p-5 transition duration-200 hover:-translate-y-0.5 sm:p-6 ${
                    isBooked
                      ? "border-blue-200/80 bg-gradient-to-r from-white/85 via-white/80 to-sky-50/75"
                      : isLastSeat
                        ? "border-orange-200/80"
                        : ""
                  }`}
                >
                  <div className="grid items-center gap-5 lg:grid-cols-12">
                    {/* Col 1: Time + Route + Pickup Note */}
                    <div className="space-y-1.5 lg:col-span-5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-display text-3xl font-extrabold tracking-tight text-[#0F172A]">
                          {formatTimeVN(trip.departureTime)}
                        </span>

                        {isBooked ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                            <QrCode className="h-3 w-3" aria-hidden="true" />
                            Vé của bạn
                          </span>
                        ) : isLastSeat ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-xs font-bold text-[#F37021]">
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-[#F37021]"
                              aria-hidden="true"
                            />
                            Sắp đầy
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-slate-200 bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            Đúng giờ
                          </span>
                        )}
                      </div>

                      <h3 className="font-display text-base font-bold text-[#0F172A]">
                        {trip.origin.name}{" "}
                        <span
                          className={
                            isBooked ? "text-blue-600" : "text-[#F37021]"
                          }
                        >
                          →
                        </span>{" "}
                        <span
                          className={
                            isBooked ? "text-blue-700" : "text-[#F37021]"
                          }
                        >
                          {trip.destination.name}
                        </span>
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        {trip.origin.addressNote && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                            {trip.origin.addressNote}
                          </span>
                        )}
                        <a
                          href={buildDirectionsUrl(trip.origin, trip.destination)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Chỉ đường Google Maps từ ${trip.origin.name} đến ${trip.destination.name}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#F37021] hover:underline"
                        >
                          <span>Bản đồ</span>
                          <ExternalLink
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        </a>
                      </div>
                    </div>

                    {/* Col 2: Capacity Progress */}
                    <div className="space-y-2 lg:col-span-4">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                          <Bus
                            className="h-3.5 w-3.5 text-slate-400"
                            aria-hidden="true"
                          />
                          Sức chứa {trip.capacity} chỗ
                        </span>
                        {isBooked ? (
                          <StatusBadge
                            status={trip.myReservation!.status}
                            waitlistPosition={
                              trip.myReservation!.waitlistPosition
                            }
                          />
                        ) : isFull ? (
                          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                            Kín chỗ ({trip.waitlistCount} chờ)
                          </span>
                        ) : (
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              isLastSeat
                                ? "border-orange-200 bg-orange-50 text-[#F37021]"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            Còn {trip.availableSeats} ghế
                          </span>
                        )}
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isBooked
                              ? "bg-blue-600"
                              : isFull
                                ? "bg-slate-600"
                                : "bg-[#F37021]"
                          }`}
                          style={{ width: `${occupancyPct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>
                          {isBooked ? (
                            <>
                              Mã vé:{" "}
                              <strong className="font-mono text-slate-800">
                                {trip.myReservation!.ticketCode}
                              </strong>
                            </>
                          ) : (
                            <>
                              Đã giữ:{" "}
                              <strong className="text-slate-800">
                                {trip.confirmedCount}/{trip.capacity} ghế
                              </strong>
                            </>
                          )}
                        </span>
                        <span
                          className={
                            isLastSeat ? "font-semibold text-[#F37021]" : ""
                          }
                        >
                          {isBooked
                            ? "Hợp lệ đi xe"
                            : isFull
                              ? "Đôn theo thứ tự FIFO"
                              : `Tỷ lệ: ${occupancyPct}%`}
                        </span>
                      </div>
                    </div>

                    {/* Col 3: Action Pill CTA */}
                    <div className="flex flex-col items-stretch gap-1.5 lg:col-span-3 lg:items-end">
                      {isBooked ? (
                        <>
                          <Link
                            href="/my-tickets"
                            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition hover:bg-blue-700"
                          >
                            <QrCode className="h-4 w-4" aria-hidden="true" />
                            <span>Xem vé &amp; Mã QR</span>
                          </Link>
                          <p className="text-center text-[11px] text-slate-400">
                            Quét tại cửa xe trước khi lên
                          </p>
                        </>
                      ) : isFull ? (
                        <>
                          <button
                            type="button"
                            disabled={booking}
                            onClick={() => openBookModal(trip)}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white/90 px-4 py-3 text-sm font-bold text-slate-800 shadow-xs transition hover:border-slate-300 hover:bg-white disabled:opacity-50"
                          >
                            <TicketPlus
                              className="h-4 w-4 text-slate-600"
                              aria-hidden="true"
                            />
                            <span>Đăng ký hàng chờ</span>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                              STT #{trip.waitlistCount + 1}
                            </span>
                          </button>
                          <p className="text-center text-[11px] text-slate-400">
                            Tự động đôn khi có sinh viên hủy vé
                          </p>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={booking}
                            onClick={() => openBookModal(trip)}
                            className="liquid-glass-orange liquid-shine inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold text-white transition hover:brightness-105 disabled:opacity-50"
                          >
                            <span>Đặt chỗ ngay</span>
                            <ArrowRight
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          </button>
                          <p className="text-center text-[11px] text-slate-400">
                            Giữ ghế Atomic tức thì
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Booking Confirmation & Ticket Result Modal */}
      <ModalDialog
        open={Boolean(selectedTrip)}
        onClose={closeBookModal}
        title={
          bookedResult
            ? "Đặt chỗ thành công"
            : selectedTrip && selectedTrip.availableSeats <= 0
              ? "Xác nhận đăng ký hàng chờ"
              : "Xác nhận đặt chỗ F-BUS"
        }
        subtitle={
          selectedTrip
            ? `${selectedTrip.origin.name} → ${selectedTrip.destination.name} · ${formatDateTimeVN(
                selectedTrip.departureTime,
              )}`
            : undefined
        }
      >
        {bookedResult ? (
          <div className="space-y-4 text-center">
            <div className="inline-flex items-center gap-2">
              <CheckCircle2
                className="h-5 w-5 text-emerald-600"
                aria-hidden="true"
              />
              <StatusBadge
                status={bookedResult.status}
                waitlistPosition={bookedResult.waitlistPosition}
              />
            </div>

            <div className="mx-auto flex w-fit flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <QRCodeSVG value={bookedResult.qrData} size={168} level="M" />
              <p className="mt-2 font-mono text-base font-bold text-[#0F172A]">
                {bookedResult.ticketCode}
              </p>
            </div>

            {bookedResult.isDemo && (
              <p className="text-xs text-amber-700">
                Đây là vé mô phỏng trên giao diện mẫu (chưa ghi vào DB).
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={closeBookModal}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Đóng
              </button>
              <Link
                href="/my-tickets"
                className="liquid-glass-orange inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold text-white"
              >
                <span>Mở Vé của tôi</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        ) : (
          selectedTrip && (
            <div className="space-y-4">
              {bookingError && (
                <div
                  role="alert"
                  className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700"
                >
                  <p>{bookingError}</p>
                  {bookingError.toLowerCase().includes("thẻ tháng") && (
                    <Link
                      href="/pass"
                      className="inline-flex items-center gap-1 font-bold text-[#F37021] hover:underline"
                    >
                      <span>Mua / gia hạn Thẻ tháng ngay</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              )}

              <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs leading-relaxed text-slate-700">
                <div className="flex items-start gap-2.5">
                  <Users
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#F37021]"
                    aria-hidden="true"
                  />
                  <p>
                    Tình trạng:{" "}
                    <strong>
                      {selectedTrip.availableSeats > 0
                        ? `Còn ${selectedTrip.availableSeats} ghế trống`
                        : `Hết ghế (hiện có ${selectedTrip.waitlistCount} người chờ)`}
                    </strong>
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                    aria-hidden="true"
                  />
                  <p>
                    Lưu ý Strike: Hủy vé <strong>Đã có chỗ</strong> sau mốc{" "}
                    <strong>T-30 phút</strong> trước giờ chạy sẽ tính{" "}
                    <strong>+1 Strike</strong>.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  autoFocus
                  onClick={closeBookModal}
                  className="rounded-full border border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 active:scale-[0.98]"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  disabled={booking}
                  onClick={handleConfirmBook}
                  className="liquid-glass-orange liquid-shine inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-white transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
                >
                  {booking && (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {booking
                      ? "Đang giữ chỗ..."
                      : selectedTrip.availableSeats > 0
                        ? "Xác nhận đặt chỗ"
                        : "Xác nhận vào hàng chờ"}
                  </span>
                </button>
              </div>
            </div>
          )
        )}
      </ModalDialog>
    </AppShell>
  );
}
