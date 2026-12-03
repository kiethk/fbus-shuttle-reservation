"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  Bus,
  Calendar,
  ChevronRight,
  Clock,
  Footprints,
  Loader2,
  Navigation,
  TrainFront,
  Wallet,
  Zap,
} from "lucide-react";
import { LocationCombobox } from "@/components/trips/LocationCombobox";
import { ApiError, apiFetch } from "@/lib/api";
import { formatTimeVN, todayIsoVN } from "@/lib/format";
import type {
  LocationItem,
  RoutingLegItem,
  RoutingOptionItem,
  RoutingSuggestResponse,
} from "@/types/student";

export type PinTarget = "origin" | "destination" | null;
export type DirectionFilter = "ALL" | "TO_CAMPUS" | "FROM_CAMPUS";

interface RouteFinderPanelProps {
  locations: LocationItem[];
  date: string;
  originId: string;
  externalDestId?: string;
  mapStopTrigger?: number;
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
  onRequestBookLeg: (leg: RoutingLegItem) => void;
  onSearchTrips: (params: {
    date: string;
    departureTime: string;
    direction: DirectionFilter;
  }) => Promise<void>;
}

export function RouteFinderPanel({
  locations,
  date,
  originId,
  externalDestId,
  mapStopTrigger = 0,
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
  onRequestBookLeg,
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
  const [departureTime, setDepartureTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<RoutingSuggestResponse | null>(null);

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

  // Clear stale map route only when origin is cleared completely; actual search runs on submit button click
  useEffect(() => {
    if (!userPin && !originId) {
      setResult(null);
      onSelectOptionRef.current(null);
    }
  }, [userPin, originId]);

  // Immediately calculate route when user clicks a stop dot directly on the map
  useEffect(() => {
    if (mapStopTrigger <= 0 || !originId) return;
    const nextDestId = externalDestId || effectiveToId;
    if (externalDestId) {
      setToLocationId(externalDestId);
    }
    if (!nextDestId || originId === nextDestId) return;
    void runSuggest(date, departureTime, originId, nextDestId, userPin, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapStopTrigger]);

  async function handleUnifiedSubmit(e: React.FormEvent) {
    e.preventDefault();
    const campusId = campusLoc?.id ?? "";
    const resolvedDestId = destPin ? "" : effectiveToId;
    let inferredDirection: DirectionFilter = "ALL";
    if (campusId && resolvedDestId === campusId) {
      inferredDirection = "TO_CAMPUS";
    } else if (campusId && originId === campusId && !userPin) {
      inferredDirection = "FROM_CAMPUS";
    }

    await Promise.all([
      onSearchTrips({
        date,
        departureTime,
        direction: inferredDirection,
      }),
      runSuggest(date, departureTime, originId, resolvedDestId, userPin, destPin),
    ]);
  }

  function handleSwap() {
    const prevFromId = originId;
    const prevToId = effectiveToId;
    onOriginChange(destPin ? "" : prevToId);
    setToLocationId(userPin ? "" : prevFromId);
    onSwapPins();
  }

  return (
    <section className="fbus-card rounded-2xl p-4 sm:p-5 space-y-3.5 sm:space-y-4">
      <div>
        <h2 className="font-display text-base font-extrabold text-[#0F172A] sm:text-lg">
          Tìm lộ trình &amp; Chuyến xe F-BUS
        </h2>
      </div>

      {/* ONE Unified Search Form */}
      <form onSubmit={handleUnifiedSubmit} className="space-y-3">
        <div className="relative grid items-end gap-2.5 sm:grid-cols-[1fr_auto_1fr]">
          <LocationCombobox
            label="Điểm xuất phát"
            placeholder="Gõ tìm trạm, KTX, ga Metro..."
            locations={sortedLocations}
            valueId={originId}
            pinnedCoords={userPin}
            isPinning={pinTarget === "origin"}
            onSelect={(id) => {
              onOriginChange(id);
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

          {/* Compact mobile swap trigger positioned between origin & destination */}
          <div className="flex items-center justify-end -my-1.5 sm:hidden">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Đảo chiều điểm xuất phát và điểm đến"
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-bold text-slate-600 active:bg-blue-50 active:text-[#2563EB]"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 rotate-90" />
              <span>Đảo chiều</span>
            </button>
          </div>

          <LocationCombobox
            label="Điểm đến"
            placeholder="Mặc định FPTU Campus..."
            locations={sortedLocations}
            valueId={destPin ? "" : effectiveToId}
            pinnedCoords={destPin}
            isPinning={pinTarget === "destination"}
            onSelect={(id) => {
              setToLocationId(id);
            }}
            onUseCurrentGps={() => onUseCurrentGps("destination")}
            onStartPinMode={() => onStartPinMode("destination")}
            onClearPin={() => onClearPin("destination")}
          />
        </div>

        <div className="grid grid-cols-2 items-end gap-2.5 sm:flex sm:flex-wrap">
          <div className="min-w-0 sm:w-44">
            <label
              htmlFor="unified-trip-date"
              className="mb-1.5 block whitespace-nowrap px-0.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase"
            >
              Ngày đi
            </label>
            <div className="relative min-w-0 overflow-hidden">
              <Calendar className="pointer-events-none absolute top-1/2 left-3 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="unified-trip-date"
                type="date"
                required
                min={todayIsoVN()}
                value={date}
                onChange={(e) => onDateChange(e.target.value)}
                className="block h-10 w-full min-w-0 max-w-full appearance-none rounded-xl border border-slate-300 bg-white pr-2 pl-9 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="min-w-0 sm:w-40">
            <label
              htmlFor="unified-trip-time"
              className="mb-1.5 flex items-center justify-between gap-1 whitespace-nowrap px-0.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase"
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
            <div className="relative min-w-0 overflow-hidden">
              <Clock className="pointer-events-none absolute top-1/2 left-3 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="unified-trip-time"
                type="time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="block h-10 w-full min-w-0 max-w-full appearance-none rounded-xl border border-slate-300 bg-white pr-2 pl-9 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="col-span-2 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-60 sm:ml-auto sm:h-10 sm:w-auto"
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
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {selectedOption.legs.map((leg, idx) => {
                const legKey = `${leg.tripId ?? leg.mode}-${idx}`;
                const depTime = leg.departureTime ? formatTimeVN(leg.departureTime) : null;
                const arrTime = leg.departureTime
                  ? formatTimeVN(
                      new Date(
                        new Date(leg.departureTime).getTime() + leg.durationMins * 60_000,
                      ).toISOString(),
                    )
                  : null;
                const isMetro = leg.mode === "METRO";
                const isWalk = leg.mode === "WALK";
                const lineBorder = isMetro
                  ? "border-[#0891B2]"
                  : isWalk
                    ? "border-dashed border-slate-300"
                    : "border-[#2563EB]";
                const startDot = isMetro
                  ? "bg-[#0891B2]"
                  : isWalk
                    ? "bg-slate-400"
                    : "bg-[#2563EB]";

                const metaParts: string[] = [];
                if (leg.mode === "FBUS") {
                  metaParts.push(`Xe ${leg.vehicleCode}`);
                  if (leg.vehicleCapacity) metaParts.push(`${leg.vehicleCapacity} chỗ`);
                } else if (isMetro) {
                  metaParts.push("Metro Tuyến 1");
                } else {
                  metaParts.push("Đi bộ chuyển trạm");
                  metaParts.push(`${leg.durationMins} phút`);
                }
                if (leg.ticketCostVnd > 0) {
                  metaParts.push(`${leg.ticketCostVnd.toLocaleString("vi-VN")}đ`);
                } else if (leg.mode === "FBUS") {
                  metaParts.push("Miễn phí (Thẻ)");
                }

                return (
                  <div
                    key={legKey}
                    className="flex items-center justify-between gap-4 px-4 py-3.5"
                  >
                    {/* Vertical MultiGo / Google Maps Transit Timeline */}
                    <div className="min-w-0 flex-1">
                      {/* Origin stop row */}
                      <div className="flex items-center gap-2.5">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${startDot}`} />
                        {depTime && (
                          <span className="w-11 shrink-0 font-mono text-xs font-extrabold text-[#0F172A]">
                            {depTime}
                          </span>
                        )}
                        <span className="truncate text-sm font-bold text-[#0F172A]">
                          {cleanStopLabel(leg.fromName)}
                        </span>
                      </div>

                      {/* Vertical connector + clean single-line leg metadata */}
                      <div className={`ml-[4px] border-l-2 py-2 pl-4 ${lineBorder}`}>
                        <p className="text-xs font-medium text-slate-500">
                          {metaParts.join(" | ")}
                          {isMetro && (
                            <span className="ml-1.5 text-[11px] text-slate-400">
                              (trả thẻ/ví giảm 1.000đ)
                            </span>
                          )}
                        </p>
                      </div>

                      {/* Destination stop row */}
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                            idx === selectedOption.legs.length - 1
                              ? "bg-[#EA580C]"
                              : "bg-slate-400"
                          }`}
                        />
                        {arrTime && (
                          <span className="w-11 shrink-0 font-mono text-xs font-bold text-slate-500">
                            {arrTime}
                          </span>
                        )}
                        <span className="truncate text-sm font-bold text-[#0F172A]">
                          {cleanStopLabel(leg.toName)}
                        </span>
                      </div>
                    </div>

                    {/* Right CTA — unified F-BUS orange */}
                    <div className="shrink-0">
                      {leg.bookableInApp && leg.tripId ? (
                        <button
                          type="button"
                          onClick={() => onRequestBookLeg(leg)}
                          className="inline-flex h-10 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14]"
                        >
                          Đặt chỗ
                        </button>
                      ) : isMetro ? (
                        <span className="whitespace-nowrap text-xs font-semibold text-[#0891B2]">
                          Mua vé tại ga
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
