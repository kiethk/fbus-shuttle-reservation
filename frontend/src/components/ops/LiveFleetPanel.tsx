"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Box,
  Bus,
  Clock,
  Eye,
  Fuel,
  Gauge,
  Map as MapIcon,
  Navigation,
  QrCode,
  Radio,
  RefreshCw,
} from "lucide-react";
import { DynamicFbusMap } from "@/components/map/DynamicFbusMap";
import { GpsBusEmbedFrame, getGpsBusBaseUrl } from "@/components/map/GpsBusEmbedFrame";
import { ApiError, apiFetch } from "@/lib/api";
import { formatTimeVN, todayIsoVN } from "@/lib/format";
import type { LiveFleetTripItem, LocationItem } from "@/types/student";

interface GpsBusVehiclePayload {
  tripId?: string;
  vehicleCode?: string;
  routeCode?: string;
  routeName?: string;
  lat?: number;
  lng?: number;
  speedKmh?: number;
  fuelLevelPct?: number;
  currentStopOrder?: number;
  headingDeg?: number;
  nextStopName?: string | null;
  status?: string;
  manualTrafficJam?: boolean;
  inRushHourHotspotId?: string | null;
  lowFuelWarning?: boolean;
  etaToNextStopSec?: number | null;
  updatedAtMs?: number;
}

interface MergedFleetTripItem extends LiveFleetTripItem {
  etaToNextStopSec?: number | null;
  nextStopName?: string | null;
  isStandbyOnly?: boolean;
}

interface LiveFleetPanelProps {
  allowDepartStop?: boolean;
  allowedVehicleCodes?: string[];
}

function formatEtaLabel(sec: number): string {
  if (sec < 60) return "Còn <1 phút";
  return `Còn ~${Math.round(sec / 60)} phút`;
}

export function LiveFleetPanel({
  allowDepartStop = false,
  allowedVehicleCodes,
}: LiveFleetPanelProps) {
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [liveTrips, setLiveTrips] = useState<LiveFleetTripItem[]>([]);
  const [gpsVehicles, setGpsVehicles] = useState<GpsBusVehiclePayload[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyTripId, setBusyTripId] = useState<string | null>(null);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [selectedVehicleCode, setSelectedVehicleCode] = useState<string | null>(null);
  const [scopeWindow, setScopeWindow] = useState<"TODAY" | "ALL">("TODAY");
  const [userPickedScope, setUserPickedScope] = useState(false);
  const [mapMode, setMapMode] = useState<"live3d" | "map2d">("live3d");
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const isCoordinatorScoped = allowedVehicleCodes !== undefined;

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [locRes, fleetRes, gpsRes] = await Promise.all([
        apiFetch<{ locations?: LocationItem[] } | LocationItem[]>("/api/locations"),
        apiFetch<{ trips?: LiveFleetTripItem[] }>("/api/trips/live"),
        fetch("/api/gps-proxy", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null) as Promise<{ ok?: boolean; vehicles?: GpsBusVehiclePayload[] } | null>,
      ]);
      setLocations(Array.isArray(locRes) ? locRes : (locRes.locations ?? []));
      const rawTrips = fleetRes.trips ?? [];
      if (allowedVehicleCodes !== undefined) {
        const allowSet = new Set(allowedVehicleCodes);
        setLiveTrips(rawTrips.filter((t) => Boolean(t.vehicleCode && allowSet.has(t.vehicleCode))));
      } else {
        setLiveTrips(rawTrips);
      }
      if (gpsRes?.ok && Array.isArray(gpsRes.vehicles) && gpsRes.vehicles.length > 0) {
        const allowSet =
          allowedVehicleCodes !== undefined ? new Set(allowedVehicleCodes) : null;
        const filteredGps = allowSet
          ? gpsRes.vehicles.filter((v) => Boolean(v.vehicleCode && allowSet.has(v.vehicleCode)))
          : gpsRes.vehicles;
        if (filteredGps.length > 0) {
          setGpsVehicles(filteredGps);
        }
      }
    } catch (err) {
      if (!silent) {
        setError(err instanceof ApiError ? err.message : "Không tải được dữ liệu đội xe.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [allowedVehicleCodes]);

  useEffect(() => {
    void loadData(false);
    const timer = window.setInterval(() => {
      void loadData(true);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [loadData]);

  useEffect(() => {
    let allowedOrigin = "";
    try {
      allowedOrigin = new URL(getGpsBusBaseUrl()).origin;
    } catch {
      return;
    }

    function handleMessage(event: MessageEvent<unknown>) {
      if (event.origin !== allowedOrigin) return;
      const data = event.data as {
        source?: string;
        type?: string;
        vehicles?: GpsBusVehiclePayload[];
      } | null;
      if (
        !data ||
        data.source !== "gps-bus-embed" ||
        data.type !== "GPS_BUS_TELEMETRY_UPDATE" ||
        !Array.isArray(data.vehicles) ||
        data.vehicles.length === 0
      ) {
        return;
      }

      setGpsVehicles((prev) => {
        const allowSet =
          allowedVehicleCodes !== undefined ? new Set(allowedVehicleCodes) : null;
        const byKey = new Map<string, GpsBusVehiclePayload>();
        for (const item of prev) {
          const k = item.tripId || item.vehicleCode;
          if (k) byKey.set(k, item);
        }
        for (const incoming of data.vehicles ?? []) {
          if (allowSet && (!incoming.vehicleCode || !allowSet.has(incoming.vehicleCode))) {
            continue;
          }
          const k = incoming.tripId || incoming.vehicleCode;
          if (!k) continue;
          const existing = byKey.get(k);
          if (
            existing?.updatedAtMs != null &&
            incoming.updatedAtMs != null &&
            incoming.updatedAtMs < existing.updatedAtMs
          ) {
            continue;
          }
          byKey.set(k, { ...existing, ...incoming });
        }
        return Array.from(byKey.values());
      });
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [allowedVehicleCodes]);

  const todayIso = todayIsoVN();

  const mergedTrips = useMemo<MergedFleetTripItem[]>(() => {
    if (gpsVehicles.length === 0) return liveTrips;

    const byTripId = new Map<string, GpsBusVehiclePayload>();
    const fallbackByVehicle = new Map<string, GpsBusVehiclePayload>();
    for (const v of gpsVehicles) {
      if (v.tripId) byTripId.set(v.tripId, v);
      if (v.vehicleCode && v.lat != null && v.lng != null) {
        const existing = fallbackByVehicle.get(v.vehicleCode);
        const isIncomingActive =
          v.status === "RUNNING" ||
          v.status === "DWELLING" ||
          v.status === "PAUSED" ||
          (v.speedKmh ?? 0) > 0;
        const isExistingActive =
          existing != null &&
          (existing.status === "RUNNING" ||
            existing.status === "DWELLING" ||
            existing.status === "PAUSED" ||
            (existing.speedKmh ?? 0) > 0);
        if (
          !existing ||
          (isIncomingActive && !isExistingActive) ||
          (isIncomingActive === isExistingActive &&
            (v.updatedAtMs ?? 0) >= (existing.updatedAtMs ?? 0))
        ) {
          fallbackByVehicle.set(v.vehicleCode, v);
        }
      }
    }

    const bestTripForVehicle = new Map<string, string>();
    const nowMs = Date.now();
    for (const [vehicleCode, gv] of fallbackByVehicle.entries()) {
      const candidates = liveTrips.filter((t) => t.vehicleCode === vehicleCode);
      if (candidates.length === 0) continue;
      // If one of the trips already matches gv.tripId directly, bind fallback there instead of overwriting another slot
      if (gv.tripId && candidates.some((t) => t.tripId === gv.tripId)) {
        bestTripForVehicle.set(vehicleCode, gv.tripId);
        continue;
      }
      candidates.sort((a, b) => {
        const routeMatchA = gv.routeCode && a.routeCode === gv.routeCode ? 0 : 1;
        const routeMatchB = gv.routeCode && b.routeCode === gv.routeCode ? 0 : 1;
        if (routeMatchA !== routeMatchB) return routeMatchA - routeMatchB;
        const distA = Math.abs(new Date(a.departureTime).getTime() - nowMs);
        const distB = Math.abs(new Date(b.departureTime).getTime() - nowMs);
        return distA - distB;
      });
      bestTripForVehicle.set(vehicleCode, candidates[0].tripId);
    }

    return liveTrips.map((trip) => {
      const direct = byTripId.get(trip.tripId);
      const fallback =
        !direct && bestTripForVehicle.get(trip.vehicleCode) === trip.tripId
          ? fallbackByVehicle.get(trip.vehicleCode)
          : undefined;
      const gps = direct ?? fallback;
      if (gps == null || gps.lat == null || gps.lng == null) return trip;

      const gpsMs = gps.updatedAtMs ?? 0;

      const speed = gps.speedKmh ?? trip.speedKmh;
      const fuel = gps.fuelLevelPct ?? trip.fuelLevelPct;
      const isTrafficJam = Boolean(
        gps.manualTrafficJam ||
          gps.inRushHourHotspotId ||
          (speed != null && speed > 0 && speed < 12),
      );
      const isLowFuel = Boolean(gps.lowFuelWarning || (fuel != null && fuel <= 15));
      const updatedIso =
        gpsMs > 0 ? new Date(gpsMs).toISOString() : trip.telemetryUpdatedAt;

      const isGpsActivelyLive =
        gps.status === "RUNNING" ||
        gps.status === "DWELLING" ||
        gps.status === "COMPLETED" ||
        (speed != null && speed > 0);

      return {
        ...trip,
        lat: gps.lat ?? trip.lat,
        lng: gps.lng ?? trip.lng,
        speedKmh: speed,
        fuelLevelPct: fuel,
        currentStopOrder: gps.currentStopOrder ?? trip.currentStopOrder,
        headingDeg: gps.headingDeg ?? trip.headingDeg,
        hasLiveTelemetry: isGpsActivelyLive || trip.hasLiveTelemetry,
        trafficJam: isTrafficJam,
        lowFuel: isLowFuel,
        telemetryUpdatedAt: updatedIso,
        etaToNextStopSec: gps.etaToNextStopSec ?? null,
        nextStopName: gps.nextStopName ?? null,
      };
    });
  }, [liveTrips, gpsVehicles]);

  useEffect(() => {
    if (loading || userPickedScope || scopeWindow !== "TODAY") return;
    const hasTodayTrip = mergedTrips.some((t) => {
      const tripDateVN = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(t.departureTime));
      return tripDateVN === todayIso || t.hasLiveTelemetry;
    });
    if (!hasTodayTrip && mergedTrips.length > 0) {
      setScopeWindow("ALL");
    }
  }, [loading, userPickedScope, scopeWindow, mergedTrips, todayIso]);

  const displayedTrips = useMemo(() => {
    const filtered = mergedTrips.filter((t) => {
      if (scopeWindow === "ALL") return true;
      const tripDateVN = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(t.departureTime));
      return tripDateVN === todayIso || t.hasLiveTelemetry;
    });

    // Ensure every active GPS vehicle in scope (e.g. standby Xe 19/20 or off-hours)
    // still shows on 2D & right-hand list using live gps-bus-xi telemetry.
    const presentVehicles = new Set(filtered.map((t) => t.vehicleCode));
    const syntheticStandby: MergedFleetTripItem[] = [];
    for (const gv of gpsVehicles) {
      const code = gv.vehicleCode?.trim();
      if (!code || presentVehicles.has(code) || gv.lat == null || gv.lng == null) continue;
      if (allowedVehicleCodes !== undefined && !allowedVehicleCodes.includes(code)) continue;
      presentVehicles.add(code);
      const speed = gv.speedKmh ?? 0;
      const fuel = gv.fuelLevelPct ?? 98;
      syntheticStandby.push({
        tripId: `gps-only-${code}`,
        routeCode: gv.routeCode || "FPTU-DEPOT",
        routeName: gv.routeName || `Xe ${code} · Trực tuyến từ GPS`,
        serviceType: "STANDARD",
        vehicleCode: code,
        capacity: 45,
        avgSpeedKmh: 38,
        fuelCostPerKm: 3500,
        lat: gv.lat,
        lng: gv.lng,
        speedKmh: speed,
        fuelLevelPct: fuel,
        currentStopOrder: gv.currentStopOrder ?? 1,
        headingDeg: gv.headingDeg ?? 0,
        hasLiveTelemetry:
          gv.status === "RUNNING" ||
          gv.status === "DWELLING" ||
          gv.status === "COMPLETED" ||
          speed > 0,
        trafficJam: Boolean(
          gv.manualTrafficJam || gv.inRushHourHotspotId || (speed > 0 && speed < 12),
        ),
        lowFuel: Boolean(gv.lowFuelWarning || fuel <= 15),
        departureTime: gv.updatedAtMs
          ? new Date(gv.updatedAtMs).toISOString()
          : new Date().toISOString(),
        telemetryUpdatedAt: gv.updatedAtMs
          ? new Date(gv.updatedAtMs).toISOString()
          : null,
        stops: [],
        etaToNextStopSec: gv.etaToNextStopSec ?? null,
        nextStopName: gv.nextStopName ?? null,
        isStandbyOnly: true,
      });
    }

    return [...filtered, ...syntheticStandby].sort((a, b) => {
      if (Boolean(a.isStandbyOnly) !== Boolean(b.isStandbyOnly)) {
        return a.isStandbyOnly ? 1 : -1;
      }
      const alertA = a.trafficJam || a.lowFuel ? 0 : 1;
      const alertB = b.trafficJam || b.lowFuel ? 0 : 1;
      if (alertA !== alertB) return alertA - alertB;
      const liveA = a.hasLiveTelemetry ? 0 : 1;
      const liveB = b.hasLiveTelemetry ? 0 : 1;
      if (liveA !== liveB) return liveA - liveB;
      return new Date(a.departureTime).getTime() - new Date(b.departureTime).getTime();
    });
  }, [mergedTrips, gpsVehicles, scopeWindow, todayIso, allowedVehicleCodes]);

  const previewTrip = useMemo(
    () => displayedTrips.find((t) => t.tripId === selectedTripId) ?? null,
    [displayedTrips, selectedTripId],
  );

  const followVehicleCode =
    previewTrip?.vehicleCode ??
    (isCoordinatorScoped
      ? (selectedVehicleCode && allowedVehicleCodes.includes(selectedVehicleCode)
          ? selectedVehicleCode
          : (displayedTrips[0]?.vehicleCode ?? allowedVehicleCodes[0] ?? null))
      : null);

  async function handleDepartStop(trip: LiveFleetTripItem) {
    const currentStop = trip.currentStopOrder ?? 1;
    setBusyTripId(trip.tripId);
    setFeedback("");
    setError("");
    try {
      const res = await apiFetch<{
        tripStatus: string;
        departedStopOrder: number;
        nextStopOrder: number;
        totalStops: number;
        noShowCount: number;
      }>(`/api/coordinator/trips/${trip.tripId}/depart-stop`, {
        method: "POST",
        body: JSON.stringify({ stopOrder: currentStop }),
      });
      setFeedback(
        `Xe ${trip.vehicleCode} (${trip.routeCode}) đã chốt rời trạm ${res.departedStopOrder}/${res.totalStops} | No-show: ${res.noShowCount} | Trạng thái: ${res.tripStatus}`,
      );
      await loadData(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể chốt rời trạm.");
    } finally {
      setBusyTripId(null);
    }
  }

  const liveCount = displayedTrips.filter((t) => t.hasLiveTelemetry).length;
  const alertCount = displayedTrips.filter((t) => t.trafficJam || t.lowFuel).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="fbus-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Chuyến đang mở ({scopeWindow === "TODAY" ? "hôm nay" : "48 giờ"})
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
            {displayedTrips.length}
          </p>
        </div>
        <div className="fbus-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Xe đang phát GPS trực tuyến
          </p>
          <p className="mt-1 flex items-center gap-2 font-display text-2xl font-extrabold text-emerald-700">
            <Radio className="h-5 w-5 animate-pulse" />
            {liveCount}
          </p>
        </div>
        <div className="fbus-card rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Cảnh báo (Kẹt xe | Sắp hết xăng)
          </p>
          <p
            className={`mt-1 font-display text-2xl font-extrabold ${
              alertCount > 0 ? "text-[#DC2626]" : "text-slate-700"
            }`}
          >
            {alertCount}
          </p>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="fbus-card rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-extrabold text-[#0F172A]">
                Bản đồ đội xe trực tuyến
                {allowedVehicleCodes && allowedVehicleCodes.length > 0
                  ? ` (${allowedVehicleCodes.map((c) => `Xe ${c}`).join(" | ")})`
                  : ""}
              </h3>
              <p className="text-xs text-slate-500">
                {previewTrip
                  ? `Đang bám theo Xe ${previewTrip.vehicleCode} (${previewTrip.routeCode})`
                  : "Cập nhật vị trí, tốc độ, nhiên liệu và cảnh báo tự động mỗi 2 giây"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isCoordinatorScoped && allowedVehicleCodes.length > 1 && (
                <div
                  role="group"
                  aria-label="Chọn nhanh xe được phân công"
                  className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold"
                >
                  {allowedVehicleCodes.map((code) => {
                    const active = followVehicleCode === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => {
                          setSelectedTripId(null);
                          setSelectedVehicleCode(code);
                        }}
                        className={`inline-flex h-8 cursor-pointer items-center rounded-lg px-2.5 transition ${
                          active
                            ? "bg-[#0F172A] text-white"
                            : "text-slate-600 hover:text-[#0F172A]"
                        }`}
                      >
                        Xe {code}
                      </button>
                    );
                  })}
                </div>
              )}

              {previewTrip && !isCoordinatorScoped && (
                <button
                  type="button"
                  onClick={() => setSelectedTripId(null)}
                  className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-[#2563EB] hover:bg-blue-100"
                >
                  Xem toàn đoàn
                </button>
              )}

              <div
                role="tablist"
                aria-label="Chế độ bản đồ"
                className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-xs font-bold"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mapMode === "live3d"}
                  onClick={() => setMapMode("live3d")}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 transition ${
                    mapMode === "live3d"
                      ? "bg-[#F37021] text-white"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>3D Live</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mapMode === "map2d"}
                  onClick={() => setMapMode("map2d")}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 transition ${
                    mapMode === "map2d"
                      ? "bg-[#0F172A] text-white"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>2D nội bộ</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => void loadData(false)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                <span>Làm mới</span>
              </button>
            </div>
          </div>

          {mapMode === "live3d" ? (
            <GpsBusEmbedFrame
              tripId={previewTrip?.isStandbyOnly ? null : (previewTrip?.tripId ?? null)}
              vehicleCode={followVehicleCode}
              theme="light"
              view="3d"
              follow={Boolean(followVehicleCode)}
              heightClass="h-[520px]"
              showExternalLink={!isCoordinatorScoped}
            />
          ) : (
            <DynamicFbusMap
              locations={locations}
              liveTrips={displayedTrips}
              previewTrip={previewTrip}
              heightClass="h-[520px]"
              audience="ops"
            />
          )}
        </div>

        <div className="fbus-card flex max-h-[612px] flex-col rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-extrabold text-[#0F172A]">
              Danh sách xe ({displayedTrips.length})
            </h3>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => {
                  setUserPickedScope(true);
                  setScopeWindow("TODAY");
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1 transition ${
                  scopeWindow === "TODAY"
                    ? "bg-white text-[#0F172A] shadow-2xs"
                    : "text-slate-500 hover:text-[#0F172A]"
                }`}
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserPickedScope(true);
                  setScopeWindow("ALL");
                }}
                className={`cursor-pointer rounded-lg px-2.5 py-1 transition ${
                  scopeWindow === "ALL"
                    ? "bg-white text-[#0F172A] shadow-2xs"
                    : "text-slate-500 hover:text-[#0F172A]"
                }`}
              >
                48 giờ
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            {displayedTrips.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Chưa có chuyến đang mở trong khung thời gian này.
              </p>
            ) : (
              displayedTrips.map((trip) => {
                const isSelected = selectedTripId === trip.tripId;
                const diffMins = (new Date(trip.departureTime).getTime() - Date.now()) / 60000;
                const canOperateNow = diffMins >= -60 && diffMins <= 15;

                return (
                  <div
                    key={trip.tripId}
                    className={`rounded-xl border p-3 text-xs transition ${
                      isSelected
                        ? "border-[#2563EB] bg-blue-50/40 ring-2 ring-[#2563EB]/15"
                        : trip.trafficJam || trip.lowFuel
                          ? "border-rose-200 bg-rose-50/60"
                          : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-[#0F172A]">
                        <Bus className="h-3.5 w-3.5 text-[#2563EB]" />
                        {trip.isStandbyOnly
                          ? `Xe ${trip.vehicleCode} | ${trip.routeCode}`
                          : `${formatTimeVN(trip.departureTime)} | Xe ${trip.vehicleCode} | ${trip.routeCode}`}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          trip.hasLiveTelemetry
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {trip.isStandbyOnly
                          ? "GPS DỰ PHÒNG"
                          : trip.hasLiveTelemetry
                            ? "LIVE GPS"
                            : "CHỜ CHẠY"}
                      </span>
                    </div>

                    <p className="mt-1 truncate text-[11px] font-medium text-slate-600">
                      {trip.routeName}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-700">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Gauge className="h-3.5 w-3.5 text-slate-400" />
                        {trip.speedKmh != null
                          ? `${Math.round(trip.speedKmh)} km/h`
                          : `${Math.round(trip.avgSpeedKmh)} km/h (TB)`}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Fuel className="h-3.5 w-3.5 text-slate-400" />
                        {trip.fuelLevelPct != null ? `${Math.round(trip.fuelLevelPct)}%` : "--"}
                      </span>
                      <span>
                        {trip.stops.length > 0
                          ? `Trạm ${trip.currentStopOrder ?? 1}/${trip.stops.length}`
                          : "Tại bãi / Dự phòng"}
                      </span>
                      {trip.etaToNextStopSec != null && trip.etaToNextStopSec > 0 && (
                        <span className="inline-flex items-center gap-1 text-[#2563EB]">
                          <Clock className="h-3 w-3" />
                          {formatEtaLabel(trip.etaToNextStopSec)}
                          {trip.nextStopName ? ` tới ${trip.nextStopName}` : ""}
                        </span>
                      )}
                    </div>

                    {(trip.trafficJam || trip.lowFuel) && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {trip.trafficJam && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            <AlertTriangle className="h-3 w-3" /> Kẹt xe (&lt;12 km/h)
                          </span>
                        )}
                        {trip.lowFuel && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <Fuel className="h-3 w-3" /> Sắp hết xăng (&le;15%)
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedVehicleCode(trip.vehicleCode);
                          setSelectedTripId((cur) => (cur === trip.tripId ? null : trip.tripId));
                        }}
                        className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold transition ${
                          isSelected
                            ? "border-[#2563EB] bg-blue-50 text-[#2563EB]"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        <span>{isSelected ? "Đang xem" : "Xem xe"}</span>
                      </button>

                      {allowDepartStop && !trip.isStandbyOnly && (
                        <>
                          <Link
                            href={`/coordinator/trips/${trip.tripId}/boarding`}
                            className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold transition ${
                              canOperateNow
                                ? "bg-[#EA580C] text-white hover:bg-[#DC5F14]"
                                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <QrCode className="h-3 w-3" />
                            <span>Điểm danh</span>
                          </Link>

                          {canOperateNow && (
                            <button
                              type="button"
                              disabled={busyTripId === trip.tripId}
                              onClick={() => void handleDepartStop(trip)}
                              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#0F172A] px-2.5 text-[11px] font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                            >
                              <Navigation className="h-3 w-3" />
                              <span>Chốt rời trạm {trip.currentStopOrder ?? 1}</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
