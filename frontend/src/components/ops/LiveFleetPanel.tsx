"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bus,
  Fuel,
  Gauge,
  Navigation,
  Radio,
  RefreshCw,
} from "lucide-react";
import { DynamicFbusMap } from "@/components/map/DynamicFbusMap";
import { ApiError, apiFetch } from "@/lib/api";
import type { LiveFleetTripItem, LocationItem } from "@/types/student";

interface LiveFleetPanelProps {
  allowDepartStop?: boolean;
  allowedRouteCodes?: string[];
}

export function LiveFleetPanel({
  allowDepartStop = false,
  allowedRouteCodes,
}: LiveFleetPanelProps) {
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [liveTrips, setLiveTrips] = useState<LiveFleetTripItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyTripId, setBusyTripId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [locRes, fleetRes] = await Promise.all([
        apiFetch<{ locations?: LocationItem[] } | LocationItem[]>("/api/locations"),
        apiFetch<{ trips?: LiveFleetTripItem[] }>("/api/trips/live"),
      ]);
      setLocations(Array.isArray(locRes) ? locRes : (locRes.locations ?? []));
      const rawTrips = fleetRes.trips ?? [];
      if (allowedRouteCodes !== undefined) {
        const allowSet = new Set(allowedRouteCodes);
        setLiveTrips(rawTrips.filter((t) => Boolean(t.routeCode && allowSet.has(t.routeCode))));
      } else {
        setLiveTrips(rawTrips);
      }
    } catch (err) {
      if (!silent) {
        setError(err instanceof ApiError ? err.message : "Không tải được dữ liệu đội xe.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [allowedRouteCodes]);

  useEffect(() => {
    void loadData(false);
    const timer = window.setInterval(() => {
      void loadData(true);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [loadData]);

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
        `Xe ${trip.vehicleCode} (${trip.routeCode}) đã chốt rời trạm ${res.departedStopOrder}/${res.totalStops} · No-show: ${res.noShowCount} · Trạng thái: ${res.tripStatus}`,
      );
      await loadData(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể chốt rời trạm.");
    } finally {
      setBusyTripId(null);
    }
  }

  const liveCount = liveTrips.filter((t) => t.hasLiveTelemetry).length;
  const alertCount = liveTrips.filter((t) => t.trafficJam || t.lowFuel).length;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="fbus-card rounded-2xl p-4">
          <p className="text-xs font-bold text-slate-500">Chuyến OPEN (48h)</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
            {liveTrips.length}
          </p>
        </div>
        <div className="fbus-card rounded-2xl p-4">
          <p className="text-xs font-bold text-slate-500">Xe đang phát GPS Live</p>
          <p className="mt-1 flex items-center gap-2 font-display text-2xl font-extrabold text-emerald-700">
            <Radio className="h-5 w-5 animate-pulse" />
            {liveCount}
          </p>
        </div>
        <div className="fbus-card rounded-2xl p-4">
          <p className="text-xs font-bold text-slate-500">Cảnh báo (Kẹt xe / Hết xăng)</p>
          <p className={`mt-1 font-display text-2xl font-extrabold ${alertCount > 0 ? "text-[#DC2626]" : "text-slate-700"}`}>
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
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-extrabold text-[#0F172A]">
                Live Fleet Map (TP.HCM · bán kính 20km quanh FPTU)
              </h3>
              <p className="text-xs text-slate-500">
                Nhận dữ liệu từ GPS Simulator qua POST /api/telemetry/ping mỗi 2 giây
              </p>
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
          <DynamicFbusMap
            locations={locations}
            liveTrips={liveTrips}
            heightClass="h-[520px]"
          />
        </div>

        <div className="fbus-card rounded-2xl p-4 space-y-3 max-h-[600px] overflow-y-auto">
          <h3 className="font-display text-sm font-extrabold text-[#0F172A]">
            Trạng thái đội xe ({liveTrips.length})
          </h3>
          {liveTrips.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có chuyến OPEN trong 48 giờ tới.</p>
          ) : (
            <div className="space-y-2.5">
              {liveTrips.map((trip) => (
                <div
                  key={trip.tripId}
                  className={`rounded-xl border p-3 text-xs ${
                    trip.trafficJam || trip.lowFuel
                      ? "border-rose-200 bg-rose-50/60"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-[#0F172A]">
                      <Bus className="h-3.5 w-3.5 text-[#2563EB]" />
                      Xe {trip.vehicleCode} · {trip.routeCode}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        trip.hasLiveTelemetry
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {trip.hasLiveTelemetry ? "LIVE GPS" : "CHỜ CHẠY"}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[11px] font-medium text-slate-600">
                    {trip.routeName}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-700">
                    <span className="inline-flex items-center gap-1">
                      <Gauge className="h-3.5 w-3.5 text-slate-400" />
                      {trip.speedKmh != null ? `${Math.round(trip.speedKmh)} km/h` : `${Math.round(trip.avgSpeedKmh)} km/h (TB)`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Fuel className="h-3.5 w-3.5 text-slate-400" />
                      {trip.fuelLevelPct != null ? `${Math.round(trip.fuelLevelPct)}%` : "--"}
                    </span>
                    <span>Trạm {trip.currentStopOrder ?? 1}/{trip.stops.length}</span>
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

                  {allowDepartStop && (
                    <div className="mt-2.5 flex justify-end">
                      <button
                        type="button"
                        disabled={busyTripId === trip.tripId}
                        onClick={() => void handleDepartStop(trip)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#0F172A] px-2.5 text-[11px] font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Chốt rời trạm {trip.currentStopOrder ?? 1}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
