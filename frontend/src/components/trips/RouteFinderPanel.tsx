"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bus,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Crosshair,
  Footprints,
  Fuel,
  Loader2,
  MapPin,
  Navigation,
  TrainFront,
  Zap,
} from "lucide-react";
import { LocationCombobox } from "@/components/trips/LocationCombobox";
import { ApiError, apiFetch } from "@/lib/api";
import { todayIsoVN } from "@/lib/format";
import type {
  BookedReservationResult,
  LocationItem,
  RoutingLegItem,
  RoutingOptionItem,
  RoutingSuggestResponse,
} from "@/types/student";

interface RouteFinderPanelProps {
  locations: LocationItem[];
  date: string;
  originId: string;
  userPin: { lat: number; lng: number } | null;
  pinSelectMode: boolean;
  selectedOption: RoutingOptionItem | null;
  onDateChange: (val: string) => void;
  onOriginChange: (id: string) => void;
  onTogglePinMode: () => void;
  onUseCurrentGps: () => void;
  onClearPin: () => void;
  onSelectOption: (option: RoutingOptionItem | null) => void;
  onSearchTrips: (targetDate: string, targetOrigin: string) => Promise<void>;
}

export function RouteFinderPanel({
  locations,
  date,
  originId,
  userPin,
  pinSelectMode,
  selectedOption,
  onDateChange,
  onOriginChange,
  onTogglePinMode,
  onUseCurrentGps,
  onClearPin,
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

  const [toLocationId, setToLocationId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RoutingSuggestResponse | null>(null);
  const [bookingLegKey, setBookingLegKey] = useState<string | null>(null);
  const [bookingFeedback, setBookingFeedback] = useState("");
  const [showOpsMetrics, setShowOpsMetrics] = useState(false);

  const effectiveToId = toLocationId || defaultDest;

  function getCustomerLabel(opt: RoutingOptionItem) {
    if (opt.strategy === "FASTEST") {
      return {
        tag: opt.badge || "Nhanh nhất",
        subtitle: opt.badge.includes("Rẻ") ? "Tối ưu thời gian & giá vé" : "Ít dừng · Đến nhanh nhất",
      };
    }
    if (opt.strategy === "LOWEST_COST") {
      return { tag: "Rẻ nhất", subtitle: "Tiết kiệm chi phí nhất" };
    }
    return {
      tag: opt.includesMetro ? "Kết hợp Metro" : "Tuyến thường",
      subtitle: opt.includesMetro ? "Metro Tuyến 1 + F-BUS" : "Lộ trình tiêu chuẩn",
    };
  }

  const runSuggest = useCallback(
    async (
      targetDate: string,
      targetOriginId: string,
      targetDestId: string,
      targetPin: { lat: number; lng: number } | null,
    ) => {
      setError("");
      setBookingFeedback("");
      if (!targetPin && !targetOriginId) {
        setResult(null);
        onSelectOption(null);
        return;
      }
      setLoading(true);
      try {
        const qs = new URLSearchParams({ date: targetDate });
        if (targetDestId) qs.set("toLocationId", targetDestId);
        if (targetPin) {
          qs.set("fromLat", String(targetPin.lat));
          qs.set("fromLng", String(targetPin.lng));
        } else if (targetOriginId) {
          qs.set("fromLocationId", targetOriginId);
        }
        const data = await apiFetch<RoutingSuggestResponse>(`/api/routing/suggest?${qs.toString()}`);
        setResult(data);
        onSelectOption(data.options[0] ?? null);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Không thể tính lộ trình tối ưu.");
      } finally {
        setLoading(false);
      }
    },
    [onSelectOption],
  );

  // Auto-suggest immediately whenever user drops/drags a map pin or gets GPS!
  useEffect(() => {
    if (!userPin) return;
    void runSuggest(date, "", effectiveToId, userPin);
  }, [userPin, date, effectiveToId, runSuggest]);

  async function handleUnifiedSubmit(e: React.FormEvent) {
    e.preventDefault();
    await Promise.all([
      onSearchTrips(date, userPin ? "" : originId),
      runSuggest(date, originId, effectiveToId, userPin),
    ]);
  }

  function handleSwap() {
    if (userPin) return;
    const prevFrom = originId;
    const prevTo = effectiveToId;
    onOriginChange(prevTo);
    setToLocationId(prevFrom);
  }

  async function handleBookLeg(leg: RoutingLegItem) {
    if (!leg.tripId || !leg.bookableInApp) return;
    const key = `${leg.tripId}-${leg.boardingStopOrder}-${leg.alightingStopOrder}`;
    setBookingLegKey(key);
    setBookingFeedback("");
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
      setBookingFeedback(
        `Đã đặt chặng ${leg.fromName} → ${leg.toName} (Xe ${leg.vehicleCode}) · Mã vé: ${res.reservation.ticketCode} (${res.reservation.status})`,
      );
      await onSearchTrips(date, userPin ? "" : originId);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Đặt chặng thất bại.");
    } finally {
      setBookingLegKey(null);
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
            showQuickGeoActions
            onSelect={(id) => {
              onOriginChange(id);
              if (id && effectiveToId && id !== effectiveToId) {
                void runSuggest(date, id, effectiveToId, null);
              }
            }}
            onUseCurrentGps={onUseCurrentGps}
            onStartPinMode={onTogglePinMode}
            onClearPin={onClearPin}
          />

          <button
            type="button"
            onClick={handleSwap}
            disabled={Boolean(userPin)}
            title="Đảo chiều đi / về"
            aria-label="Đảo chiều điểm xuất phát và điểm đến"
            className="hidden h-11 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-[#2563EB] hover:bg-blue-50 hover:text-[#2563EB] disabled:opacity-40 sm:inline-flex"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <LocationCombobox
            label="Điểm đến"
            placeholder="Mặc định FPTU Campus..."
            locations={sortedLocations}
            valueId={effectiveToId}
            onSelect={(id) => {
              setToLocationId(id);
              if ((userPin || originId) && id) {
                void runSuggest(date, originId, id, userPin);
              }
            }}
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

          <button
            type="button"
            onClick={onUseCurrentGps}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB]"
          >
            <Crosshair className="h-3.5 w-3.5 shrink-0" />
            <span>Vị trí hiện tại</span>
          </button>

          <button
            type="button"
            onClick={onTogglePinMode}
            className={`inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-bold transition ${
              pinSelectMode
                ? "border-[#EA580C] bg-orange-50 text-[#EA580C]"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#EA580C] hover:text-[#EA580C]"
            }`}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            <span>{pinSelectMode ? "Click lên bản đồ →" : "Đặt ghim"}</span>
          </button>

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

      {bookingFeedback && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{bookingFeedback}</span>
        </div>
      )}

      {result?.outOfServiceArea && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-semibold text-amber-800">
          {result.message}
        </div>
      )}

      {/* 2 Horizontal Accordion Route Rows (Nhanh nhất & Rẻ nhất) */}
      {result && result.options.length > 0 && (
        <div className="space-y-2.5 border-t border-slate-100 pt-3">
          {result.options.map((opt) => {
            const isSelected = selectedOption?.strategy === opt.strategy;
            const ui = getCustomerLabel(opt);
            return (
              <div
                key={opt.strategy}
                className={`overflow-hidden rounded-2xl border transition ${
                  isSelected
                    ? "border-[#2563EB] bg-blue-50/35 ring-2 ring-[#2563EB]/15"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                {/* Row Header */}
                <button
                  type="button"
                  onClick={() => onSelectOption(opt)}
                  className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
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
                          <Fuel className="h-3 w-3" />
                        )}
                        {ui.tag}
                      </span>
                      {opt.includesMetro && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-cyan-100 px-2 py-0.5 text-[10px] font-extrabold text-[#0891B2]">
                          <TrainFront className="h-3 w-3" />
                          Có Metro L1
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-slate-500">
                        {opt.totalDistanceKm} km · {opt.totalStops} trạm
                      </span>
                    </div>

                    {/* Compact Leg Summary Strip */}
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
                                  : leg.mode === "ACCESS"
                                    ? "bg-orange-50 text-[#EA580C]"
                                    : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {leg.mode === "FBUS"
                              ? `Xe ${leg.vehicleCode}`
                              : leg.mode === "METRO"
                                ? "Metro L1"
                                : leg.mode === "ACCESS"
                                  ? `Xe máy ${leg.durationMins}p`
                                  : `Đi bộ ${leg.durationMins}p`}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <p className="font-mono text-base font-extrabold text-[#0F172A]">
                        {opt.totalEtaMins} phút
                      </p>
                      <p className="text-xs font-bold text-slate-600">
                        {opt.totalTicketCostVnd === 0
                          ? "Miễn phí (Thẻ)"
                          : `${opt.totalTicketCostVnd.toLocaleString("vi-VN")}đ`}
                      </p>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-400 transition-transform ${
                        isSelected ? "rotate-180 text-[#2563EB]" : ""
                      }`}
                    />
                  </div>
                </button>

                {/* Accordion Expanded Legs inside selected Row */}
                {isSelected && (
                  <div className="border-t border-slate-200/80 bg-slate-50/70 px-4 py-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-bold text-slate-600">
                        Các chặng di chuyển
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowOpsMetrics((v) => !v)}
                        className="cursor-pointer text-[11px] font-semibold text-slate-500 underline hover:text-slate-800"
                      >
                        {showOpsMetrics ? "Ẩn chi phí xăng" : "Xem chi phí xăng"}
                      </button>
                    </div>

                    {showOpsMetrics && (
                      <p className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-600">
                        Chi phí nhiên liệu vận hành ước tính: <b>~{opt.totalFuelCostPerPassengerVnd.toLocaleString("vi-VN")}đ/khách</b> · {opt.tradeoffSummary}
                      </p>
                    )}

                    <div className="space-y-2">
                      {opt.legs.map((leg, idx) => {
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
                                  {leg.fromName} → {leg.toName}
                                </p>
                                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                  <span className="font-semibold text-slate-700">
                                    {leg.mode === "FBUS"
                                      ? `Xe ${leg.vehicleCode} · ${leg.routeCode}${leg.vehicleCapacity ? ` (${leg.vehicleCapacity} chỗ)` : ""}`
                                      : leg.mode === "METRO"
                                        ? "Metro Tuyến 1 (vé tham khảo)"
                                        : leg.mode === "ACCESS"
                                          ? "Xe máy / GrabBike ra trạm"
                                          : "Đi bộ ra trạm"}
                                  </span>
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
            );
          })}
        </div>
      )}
    </section>
  );
}
