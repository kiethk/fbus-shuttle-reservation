"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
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
import { ApiError, apiFetch } from "@/lib/api";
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
  userPin: { lat: number; lng: number } | null;
  pinSelectMode: boolean;
  selectedOption: RoutingOptionItem | null;
  onTogglePinMode: () => void;
  onUseCurrentGps: () => void;
  onClearPin: () => void;
  onSelectOption: (option: RoutingOptionItem | null) => void;
  onBookedSegment: () => Promise<void>;
}

export function RouteFinderPanel({
  locations,
  date,
  userPin,
  pinSelectMode,
  selectedOption,
  onTogglePinMode,
  onUseCurrentGps,
  onClearPin,
  onSelectOption,
  onBookedSegment,
}: RouteFinderPanelProps) {
  const campusLoc = locations.find(
    (l) => l.kind === "CAMPUS" || l.name.toLowerCase().includes("fptu"),
  );
  const defaultDest = campusLoc?.id ?? "";
  const sortedDestinations = campusLoc
    ? [campusLoc, ...locations.filter((l) => l.id !== campusLoc.id)]
    : locations;

  const [fromLocationId, setFromLocationId] = useState("");
  const [toLocationId, setToLocationId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RoutingSuggestResponse | null>(null);
  const [bookingLegKey, setBookingLegKey] = useState<string | null>(null);
  const [bookingFeedback, setBookingFeedback] = useState("");

  const effectiveToId = toLocationId || defaultDest;

  async function handleSuggest() {
    setError("");
    setBookingFeedback("");
    if (!userPin && !fromLocationId) {
      setError("Chọn 1 điểm đón, bấm GPS hiện tại, hoặc click đặt ghim trên bản đồ.");
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams({ date });
      if (effectiveToId) qs.set("toLocationId", effectiveToId);
      if (userPin) {
        qs.set("fromLat", String(userPin.lat));
        qs.set("fromLng", String(userPin.lng));
      } else if (fromLocationId) {
        qs.set("fromLocationId", fromLocationId);
      }
      const data = await apiFetch<RoutingSuggestResponse>(`/api/routing/suggest?${qs.toString()}`);
      setResult(data);
      onSelectOption(data.options[0] ?? null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tính lộ trình tối ưu.");
    } finally {
      setLoading(false);
    }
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
      await onBookedSegment();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Đặt chặng thất bại.");
    } finally {
      setBookingLegKey(null);
    }
  }

  return (
    <section className="fbus-card rounded-2xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#0F172A]">
            Gợi ý lộ trình thông minh
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Chọn điểm đón, dùng GPS hoặc đặt ghim trên bản đồ (bán kính 20km quanh FPTU Campus)
          </p>
        </div>
      </div>

      {/* Origin modes: Dropdown OR GPS OR Map Pin */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-600">Điểm xuất phát</label>
          {userPin ? (
            <div className="flex items-center justify-between rounded-xl border border-orange-200 bg-orange-50 px-3 py-2.5 text-xs font-semibold text-orange-800">
              <span className="inline-flex items-center gap-1.5 truncate">
                <MapPin className="h-4 w-4 shrink-0 text-[#EA580C]" />
                Ghim bản đồ ({userPin.lat.toFixed(4)}, {userPin.lng.toFixed(4)})
              </span>
              <button
                type="button"
                onClick={onClearPin}
                className="ml-2 cursor-pointer text-[11px] font-bold text-orange-700 underline hover:text-orange-900"
              >
                Đổi trạm
              </button>
            </div>
          ) : (
            <select
              value={fromLocationId}
              onChange={(e) => setFromLocationId(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none focus:border-[#2563EB]"
            >
              <option value="">-- Chọn trạm / ga Metro --</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.kind === "METRO_STATION" ? "[Metro] " : loc.kind === "CAMPUS" ? "[Hub] " : ""}
                  {loc.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-600">Điểm đến</label>
          <select
            value={effectiveToId}
            onChange={(e) => setToLocationId(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800 outline-none focus:border-[#2563EB]"
          >
            {!campusLoc && <option value="">FPTU Campus (mặc định)</option>}
            {sortedDestinations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.kind === "METRO_STATION" ? "[Metro] " : loc.kind === "CAMPUS" ? "[Hub] " : ""}
                {loc.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Action bar: GPS + Click Pin + Suggest CTA */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onUseCurrentGps}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition hover:border-[#2563EB] hover:text-[#2563EB]"
        >
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Vị trí hiện tại (GPS)</span>
        </button>

        <button
          type="button"
          onClick={onTogglePinMode}
          className={`inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition ${
            pinSelectMode
              ? "border-[#EA580C] bg-orange-50 text-[#EA580C]"
              : "border-slate-200 bg-white text-slate-700 hover:border-[#EA580C] hover:text-[#EA580C]"
          }`}
        >
          <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{pinSelectMode ? "Đang bật: Click lên bản đồ →" : "Đặt ghim trên bản đồ"}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleSuggest()}
          disabled={loading}
          className="ml-auto inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Navigation className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Tìm lộ trình tối ưu</span>
        </button>
      </div>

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

      {/* 3 Trade-off cards */}
      {result && result.options.length > 0 && (
        <div className="space-y-3 pt-1">
          <div className="grid gap-3 md:grid-cols-3">
            {result.options.map((opt) => {
              const isSelected = selectedOption?.strategy === opt.strategy;
              return (
                <button
                  key={opt.strategy}
                  type="button"
                  onClick={() => onSelectOption(opt)}
                  className={`cursor-pointer rounded-2xl border p-3.5 text-left transition ${
                    isSelected
                      ? "border-[#2563EB] bg-blue-50/60 ring-2 ring-[#2563EB]/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                        opt.strategy === "FASTEST"
                          ? "bg-orange-100 text-[#EA580C]"
                          : opt.strategy === "LOWEST_COST"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-cyan-100 text-[#0891B2]"
                      }`}
                    >
                      {opt.strategy === "FASTEST" && <Zap className="h-3 w-3" />}
                      {opt.strategy === "LOWEST_COST" && <Fuel className="h-3 w-3" />}
                      {opt.strategy === "BALANCED_MULTIMODAL" && <TrainFront className="h-3 w-3" />}
                      {opt.badge}
                    </span>
                    <span className="font-mono text-sm font-extrabold text-[#0F172A]">
                      {opt.totalEtaMins}p
                    </span>
                  </div>
                  <p className="mt-2 text-xs font-bold text-[#0F172A]">{opt.label}</p>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-slate-600">
                    <span>{opt.totalDistanceKm} km</span>
                    <span>{opt.totalStops} trạm</span>
                    <span className="font-bold text-[#0F172A]">
                      {opt.totalTicketCostVnd === 0
                        ? "0đ (Thẻ)"
                        : `${opt.totalTicketCostVnd.toLocaleString("vi-VN")}đ`}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Xăng/khách: ~{opt.totalFuelCostPerPassengerVnd.toLocaleString("vi-VN")}đ
                  </p>
                </button>
              );
            })}
          </div>

          {/* Selected Option Leg-by-Leg Detail + Segment Booking */}
          {selectedOption && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-700">
                  Phân tích Trade-off: <span className="font-medium text-slate-600">{selectedOption.tradeoffSummary}</span>
                </p>
              </div>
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
                                : "bg-[#2563EB]"
                          }`}
                        >
                          {leg.mode === "METRO" ? (
                            <TrainFront className="h-4 w-4" />
                          ) : leg.mode === "WALK" ? (
                            <Footprints className="h-4 w-4" />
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
                                ? `${leg.routeCode} · Xe ${leg.vehicleCode} (${leg.serviceType})`
                                : leg.mode === "METRO"
                                  ? "Metro Tuyến 1 (vé tham khảo)"
                                  : "Đi bộ"}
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
                          {leg.mode === "METRO" ? "Mua vé tại ga Metro" : "Di chuyển bộ"}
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
