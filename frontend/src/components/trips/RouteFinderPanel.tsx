"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bus,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Footprints,
  Loader2,
  Navigation,
  QrCode,
  TrainFront,
  Wallet,
  Zap,
} from "lucide-react";
import { LocationCombobox } from "@/components/trips/LocationCombobox";
import { ApiError, apiFetch } from "@/lib/api";
import { saveCheckoutSession } from "@/lib/checkoutStorage";
import { formatTimeVN, todayIsoVN } from "@/lib/format";
import type {
  BookedReservationResult,
  CheckoutResponse,
  LocationItem,
  RoutingLegItem,
  RoutingOptionItem,
  RoutingSuggestResponse,
} from "@/types/student";

export type PinTarget = "origin" | "destination" | null;

interface RouteFinderPanelProps {
  locations: LocationItem[];
  date: string;
  originId: string;
  userPin: { lat: number; lng: number } | null;
  destPin: { lat: number; lng: number } | null;
  pinTarget: PinTarget;
  selectedOption: RoutingOptionItem | null;
  onDateChange: (val: string) => void;
  onOriginChange: (id: string) => void;
  onStartPinMode: (target: "origin" | "destination") => void;
  onUseCurrentGps: (target: "origin" | "destination") => void;
  onClearPin: (target: "origin" | "destination") => void;
  onSwapPins: () => void;
  onSelectOption: (option: RoutingOptionItem | null) => void;
  onSearchTrips: (targetDate: string, targetOrigin: string) => Promise<void>;
}

export function RouteFinderPanel({
  locations,
  date,
  originId,
  userPin,
  destPin,
  pinTarget,
  selectedOption,
  onDateChange,
  onOriginChange,
  onStartPinMode,
  onUseCurrentGps,
  onClearPin,
  onSwapPins,
  onSelectOption,
  onSearchTrips,
}: RouteFinderPanelProps) {
  const campusLoc = locations.find(
    (l) => l.kind === "CAMPUS" || l.name.toLowerCase().includes("fptu"),
  );
  const defaultDest = campusLoc?.id ?? "";
  const sortedLocations = campusLoc
    ? [campusLoc, ...locations.filter((l) => l.id !== campusLoc.id)]
    : locations;

  const router = useRouter();
  const [toLocationId, setToLocationId] = useState("");
  const [departureTime, setDepartureTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RoutingSuggestResponse | null>(null);
  const [bookingLegKey, setBookingLegKey] = useState<string | null>(null);
  const [payingReservationId, setPayingReservationId] = useState<string | null>(null);
  const [bookedLeg, setBookedLeg] = useState<{
    reservation: BookedReservationResult;
    routeLabel: string;
    vehicleCode: string | null;
    departureTime: string | null;
  } | null>(null);

  const effectiveToId = toLocationId || defaultDest;

  function getOptionTitle(opt: RoutingOptionItem) {
    if (opt.strategy === "FASTEST") {
      return opt.badge?.includes("Rẻ") ? "Nhanh & Rẻ nhất" : "Nhanh nhất";
    }
    return "Rẻ nhất";
  }

  function cleanStopLabel(name: string) {
    if (!name) return "Vị trí của bạn";
    return name.startsWith("Vị trí đã chọn") ? "Vị trí của bạn" : name;
  }

  const onSelectOptionRef = useRef(onSelectOption);
  onSelectOptionRef.current = onSelectOption;

  const runSuggest = useCallback(
    async (
      targetDate: string,
      targetTime: string,
      targetOriginId: string,
      targetDestId: string,
      targetFromPin: { lat: number; lng: number } | null,
      targetToPin: { lat: number; lng: number } | null,
    ) => {
      setError("");
      setBookedLeg(null);
      if (!targetFromPin && !targetOriginId) {
        setResult(null);
        onSelectOptionRef.current(null);
        return;
      }
      setLoading(true);
      try {
        const qs = new URLSearchParams({ date: targetDate });
        if (targetTime) {
          qs.set("departureTime", targetTime);
        }
        if (targetOriginId) {
          qs.set("fromLocationId", targetOriginId);
        }
        if (targetFromPin) {
          qs.set("fromLat", String(targetFromPin.lat));
          qs.set("fromLng", String(targetFromPin.lng));
        }
        if (targetDestId) {
          qs.set("toLocationId", targetDestId);
        }
        if (targetToPin) {
          qs.set("toLat", String(targetToPin.lat));
          qs.set("toLng", String(targetToPin.lng));
        }
        const data = await apiFetch<RoutingSuggestResponse>(`/api/routing/suggest?${qs.toString()}`);
        setResult(data);
        onSelectOptionRef.current(data.options[0] ?? null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Không thể tính lộ trình tối ưu.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Auto-suggest whenever origin, destination, date, time, or map pin updates; clear map route when origin is cleared
  useEffect(() => {
    if (!userPin && !originId) {
      setResult(null);
      onSelectOptionRef.current(null);
      return;
    }
    if (!destPin && !effectiveToId) return;
    if (!userPin && !destPin && originId === effectiveToId) return;
    void runSuggest(date, departureTime, originId, destPin ? "" : effectiveToId, userPin, destPin);
  }, [userPin, destPin, date, departureTime, originId, effectiveToId, runSuggest]);

  async function handleUnifiedSubmit(e: React.FormEvent) {
    e.preventDefault();
    await Promise.all([
      onSearchTrips(date, ""),
      runSuggest(date, departureTime, originId, destPin ? "" : effectiveToId, userPin, destPin),
    ]);
  }

  function handleSwap() {
    const prevFromId = originId;
    const prevToId = effectiveToId;
    onOriginChange(destPin ? "" : prevToId);
    setToLocationId(userPin ? "" : prevFromId);
    onSwapPins();
  }

  async function handleBookLeg(leg: RoutingLegItem) {
    if (!leg.tripId || !leg.bookableInApp) return;
    const key = `${leg.tripId}-${leg.boardingStopOrder}-${leg.alightingStopOrder}`;
    setBookingLegKey(key);
    setBookedLeg(null);
    setError("");
    try {
      const res = await apiFetch<{ reservation: BookedReservationResult }>("/api/reservations", {
        method: "POST",
        body: JSON.stringify({
          tripId: leg.tripId,
          boardingStopOrder: leg.boardingStopOrder,
          alightingStopOrder: leg.alightingStopOrder,
        }),
      });
      if (res.reservation.status === "CONFIRMED") {
        window.dispatchEvent(new Event("fbus:wallet-updated"));
      }
      setBookedLeg({
        reservation: res.reservation,
        routeLabel: `${leg.fromName} → ${leg.toName}`,
        vehicleCode: leg.vehicleCode,
        departureTime: leg.departureTime,
      });
      await onSearchTrips(date, "");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Đặt chặng thất bại.");
    } finally {
      setBookingLegKey(null);
    }
  }

  async function handlePayBookedLeg() {
    if (!bookedLeg) return;
    const resId = bookedLeg.reservation.id;
    setPayingReservationId(resId);
    setError("");
    try {
      const res = await apiFetch<CheckoutResponse>(`/api/reservations/${resId}/pay`, {
        method: "POST",
      });
      saveCheckoutSession({
        orderCode: res.orderCode,
        purpose: "ticket",
        reservationId: resId,
        ticketCode: bookedLeg.reservation.ticketCode,
        routeLabel: bookedLeg.routeLabel,
        departureTime: bookedLeg.departureTime ?? undefined,
        amount: res.amount,
        checkoutUrl: res.checkoutUrl,
        qrCode: res.qrCode,
        mockMode: res.mockMode,
        paymentExpiresAt: null,
        createdAt: new Date().toISOString(),
      });
      router.push(`/pass/checkout?orderCode=${res.orderCode}&purpose=ticket`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể mở cổng thanh toán PayOS.");
      setPayingReservationId(null);
    }
  }

  return (
    <section className="fbus-card rounded-2xl p-5 space-y-4">
      <div>
        <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
          Tìm lộ trình &amp; Chuyến xe F-BUS
        </h2>
      </div>

      {/* ONE Unified Search Form */}
      <form onSubmit={handleUnifiedSubmit} className="space-y-3">
        <div className="grid items-end gap-2.5 sm:grid-cols-[1fr_auto_1fr]">
          <LocationCombobox
            label="Điểm xuất phát"
            placeholder="Gõ tìm trạm, KTX, ga Metro..."
            locations={sortedLocations}
            valueId={originId}
            pinnedCoords={userPin}
            isPinning={pinTarget === "origin"}
            onSelect={(id) => {
              onOriginChange(id);
              if (id && (destPin || (effectiveToId && id !== effectiveToId))) {
                void runSuggest(date, departureTime, id, destPin ? "" : effectiveToId, null, destPin);
              }
            }}
            onUseCurrentGps={() => onUseCurrentGps("origin")}
            onStartPinMode={() => onStartPinMode("origin")}
            onClearPin={() => onClearPin("origin")}
          />

          <button
            type="button"
            onClick={handleSwap}
            title="Đảo chiều đi / về"
            aria-label="Đảo chiều điểm xuất phát và điểm đến"
            className="hidden h-11 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-[#2563EB] hover:bg-blue-50 hover:text-[#2563EB] sm:inline-flex"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <LocationCombobox
            label="Điểm đến"
            placeholder="Mặc định FPTU Campus..."
            locations={sortedLocations}
            valueId={destPin ? "" : effectiveToId}
            pinnedCoords={destPin}
            isPinning={pinTarget === "destination"}
            onSelect={(id) => {
              setToLocationId(id);
              if ((userPin || originId) && id) {
                void runSuggest(date, departureTime, userPin ? "" : originId, id, userPin, null);
              }
            }}
            onUseCurrentGps={() => onUseCurrentGps("destination")}
            onStartPinMode={() => onStartPinMode("destination")}
            onClearPin={() => onClearPin("destination")}
          />
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="w-full sm:w-44">
            <label
              htmlFor="unified-trip-date"
              className="mb-1.5 block whitespace-nowrap px-0.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase"
            >
              Ngày đi
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="unified-trip-date"
                type="date"
                required
                min={todayIsoVN()}
                value={date}
                onChange={(e) => onDateChange(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white pr-2.5 pl-9 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="w-full sm:w-40">
            <label
              htmlFor="unified-trip-time"
              className="mb-1.5 flex items-center justify-between whitespace-nowrap px-0.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase"
            >
              <span>Giờ đi (từ)</span>
              {departureTime && (
                <button
                  type="button"
                  onClick={() => setDepartureTime("")}
                  className="cursor-pointer text-[10px] font-semibold normal-case text-[#2563EB] hover:underline"
                >
                  Sớm nhất
                </button>
              )}
            </label>
            <div className="relative">
              <Clock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="unified-trip-time"
                type="time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="h-10 w-full rounded-xl border border-slate-300 bg-white pr-2.5 pl-9 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="ml-auto inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Navigation className="h-4 w-4" />
            )}
            <span>Tìm chuyến &amp; Lộ trình</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {bookedLeg && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            bookedLeg.reservation.status === "PENDING_PAYMENT"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Đã giữ chỗ {bookedLeg.routeLabel}
              {bookedLeg.vehicleCode ? ` (Xe ${bookedLeg.vehicleCode})` : ""} · Mã vé:{" "}
              <strong className="font-mono">{bookedLeg.reservation.ticketCode}</strong>
              {bookedLeg.reservation.status === "WAITLISTED" && " (Hàng chờ FIFO)"}
            </span>
          </div>

          {bookedLeg.reservation.status === "PENDING_PAYMENT" ? (
            <button
              type="button"
              disabled={payingReservationId === bookedLeg.reservation.id}
              onClick={() => void handlePayBookedLeg()}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-[#EA580C] px-3 text-xs font-bold text-white transition hover:bg-[#DC5F14] disabled:opacity-60"
            >
              {payingReservationId === bookedLeg.reservation.id ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CreditCard className="h-3.5 w-3.5" />
              )}
              <span>Thanh toán PayOS ngay</span>
            </button>
          ) : (
            <Link
              href="/my-tickets"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-bold text-white transition hover:bg-emerald-800"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>Xem mã QR vé</span>
            </Link>
          )}
        </div>
      )}

      {result?.outOfServiceArea && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-semibold text-amber-800">
          {result.message}
        </div>
      )}

      {/* 2 Clean Horizontal Rows + Shared Detail Panel Below */}
      {result && result.options.length > 0 && (
        <div className="space-y-3 border-t border-slate-100 pt-3">
          {(result.nearestOriginNote || result.nearestDestNote) && (
            <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 space-y-0.5">
              {result.nearestOriginNote && <p>{result.nearestOriginNote}</p>}
              {result.nearestDestNote && <p>{result.nearestDestNote}</p>}
            </div>
          )}

          <div className="space-y-2">
            {result.options.slice(0, 2).map((opt) => {
              const isSelected = selectedOption?.strategy === opt.strategy;
              const title = getOptionTitle(opt);
              return (
                <button
                  key={opt.strategy}
                  type="button"
                  onClick={() => onSelectOption(opt)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                    isSelected
                      ? "border-[#2563EB] bg-blue-50/50 ring-2 ring-[#2563EB]/15"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                          opt.strategy === "FASTEST"
                            ? "bg-orange-100 text-[#EA580C]"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {opt.strategy === "FASTEST" ? (
                          <Zap className="h-3 w-3" />
                        ) : (
                          <Wallet className="h-3 w-3" />
                        )}
                        {title}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500">
                        {opt.totalDistanceKm} km · {opt.totalStops} trạm
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 text-[11px] font-semibold text-slate-700">
                      {opt.legs.map((leg, i) => (
                        <span key={`${leg.mode}-${i}`} className="inline-flex items-center gap-1">
                          {i > 0 && <ChevronRight className="h-3 w-3 text-slate-400" />}
                          <span
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              leg.mode === "METRO"
                                ? "bg-cyan-50 text-[#0891B2]"
                                : leg.mode === "FBUS"
                                  ? "bg-blue-50 text-[#2563EB]"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {leg.mode === "FBUS"
                              ? `Xe ${leg.vehicleCode}`
                              : leg.mode === "METRO"
                                ? "Metro L1"
                                : `Chuyển trạm ${leg.durationMins}p`}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-mono text-base font-extrabold text-[#0F172A]">
                      {opt.totalEtaMins} phút
                    </p>
                    <p className="text-xs font-bold text-slate-600">
                      {opt.totalTicketCostVnd === 0
                        ? "Miễn phí (Thẻ)"
                        : `${opt.totalTicketCostVnd.toLocaleString("vi-VN")}đ`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedOption && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#0F172A]">
                Chi tiết hành trình ({selectedOption.totalEtaMins} phút · {selectedOption.totalDistanceKm} km)
              </p>

              <div className="space-y-2">
                {selectedOption.legs.map((leg, idx) => {
                  const legKey = `${leg.tripId ?? leg.mode}-${idx}`;
                  const isBooking =
                    bookingLegKey === `${leg.tripId}-${leg.boardingStopOrder}-${leg.alightingStopOrder}`;
                  return (
                    <div
                      key={legKey}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${
                            leg.mode === "METRO"
                              ? "bg-[#0891B2]"
                              : leg.mode === "WALK"
                                ? "bg-slate-500"
                                : leg.mode === "ACCESS"
                                  ? "bg-[#EA580C]"
                                  : "bg-[#2563EB]"
                          }`}
                        >
                          {leg.mode === "METRO" ? (
                            <TrainFront className="h-4 w-4" />
                          ) : leg.mode === "WALK" ? (
                            <Footprints className="h-4 w-4" />
                          ) : leg.mode === "ACCESS" ? (
                            <Navigation className="h-4 w-4" />
                          ) : (
                            <Bus className="h-4 w-4" />
                          )}
                        </span>
                        <div className="text-xs">
                          <p className="font-bold text-[#0F172A]">
                            {cleanStopLabel(leg.fromName)} → {cleanStopLabel(leg.toName)}
                          </p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                            <span className="font-semibold text-slate-700">
                              {leg.mode === "FBUS"
                                ? `Xe F-BUS ${leg.vehicleCode}${leg.vehicleCapacity ? ` (${leg.vehicleCapacity} chỗ)` : ""}`
                                : leg.mode === "METRO"
                                  ? "Metro Tuyến 1 (trả thẻ/ví giảm 1.000đ)"
                                  : "Đi bộ chuyển trạm"}
                            </span>
                            {leg.departureTime && (
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-800">
                                Đón ~{formatTimeVN(leg.departureTime)}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-0.5">
                              <Clock className="h-3 w-3" /> {leg.durationMins}p
                            </span>
                            <span>{leg.distanceKm} km</span>
                            {leg.ticketCostVnd > 0 && (
                              <span className="font-semibold text-slate-700">
                                {leg.ticketCostVnd.toLocaleString("vi-VN")}đ
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      {leg.bookableInApp && leg.tripId ? (
                        <button
                          type="button"
                          disabled={isBooking}
                          onClick={() => void handleBookLeg(leg)}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#2563EB] px-3 text-xs font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
                        >
                          {isBooking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                          <span>Đặt chặng này</span>
                        </button>
                      ) : (
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                          {leg.mode === "METRO"
                            ? "Mua vé tại ga Metro"
                            : leg.mode === "ACCESS"
                              ? "Tự di chuyển ra trạm"
                              : "Đi bộ"}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
