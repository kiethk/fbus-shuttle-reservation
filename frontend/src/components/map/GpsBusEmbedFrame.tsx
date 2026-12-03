"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, Gauge, Radio } from "lucide-react";
import type { RoutingOptionItem } from "@/types/student";

export type GpsBusDispatchPhase =
  | "STANDBY_DEPOT"
  | "DEPOT_IDLE"
  | "DEADHEAD_TO_ORIGIN"
  | "STAGING_AT_ORIGIN"
  | "IN_SERVICE"
  | "RETURNING_TO_DEPOT";

export interface GpsBusPassengerProgress {
  tripId: string;
  vehicleCode: string;
  routeCode: string;
  status: string;
  dispatchPhase: GpsBusDispatchPhase;
  speedKmh: number;
  fuelLevelPct: number;
  currentStopOrder: number;
  departureTimeIso: string | null;
  secondsUntilDeparture: number | null;
  boardStopOrder: number | null;
  boardStopName: string | null;
  distanceToBoardMeters: number | null;
  etaToBoardSec: number | null;
  stopsRemainingToBoard: number | null;
  alightStopOrder: number | null;
  alightStopName: string | null;
  distanceToAlightMeters: number | null;
  etaToAlightSec: number | null;
  stopsRemainingToAlight: number | null;
  isApproachingAlight: boolean;
  hasArrivedAtAlight: boolean;
}

export interface GpsBusTelemetryVehicle {
  tripId: string;
  vehicleCode: string;
  lat: number;
  lng: number;
  speedKmh: number;
  fuelLevelPct: number;
  currentStopOrder: number;
  headingDeg: number;
  etaToNextStopSec: number | null;
}

export interface GpsBusStopSelection {
  locationId: string;
  name: string;
  lat?: number;
  lng?: number;
}

export interface GpsBusRouteSelection {
  tripId: string;
  routeCode: string;
  vehicleCode: string;
  originName: string;
  originLat: number;
  originLng: number;
  destName: string;
  destLat: number;
  destLng: number;
}

export const DEFAULT_GPS_BUS_URL = "https://gps-bus-xi.vercel.app";

export function getGpsBusBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_GPS_BUS_URL?.trim();
  return (configured || DEFAULT_GPS_BUS_URL).replace(/\/+$/, "");
}

function pickMatchingTelemetryVehicle(
  vehicles: GpsBusTelemetryVehicle[],
  targetTripId?: string | null,
  targetVehicleCode?: string | null,
): GpsBusTelemetryVehicle | null {
  if (vehicles.length === 0) return null;
  const normTrip = targetTripId?.trim();
  const normVeh = targetVehicleCode?.trim();
  if (!normTrip && !normVeh) return vehicles[0] ?? null;

  if (normTrip) {
    const byTrip = vehicles.find((v) => v.tripId === normTrip);
    if (byTrip) return byTrip;
  }
  if (normVeh) {
    const byVeh = vehicles.find((v) => v.vehicleCode === normVeh);
    if (byVeh) return byVeh;
  }
  return null;
}

function formatArrivalMinutes(seconds: number | null): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 60) return "Sắp tới trạm";
  return `Khoảng ${Math.max(1, Math.round(seconds / 60))} phút tới trạm kế`;
}

export interface GpsBusEmbedFrameProps {
  tripId?: string | null;
  vehicleCode?: string | null;
  focusTripId?: string | null;
  focusVehicleCode?: string | null;
  boardStop?: number | null;
  alightStop?: number | null;
  ticketStatus?: string | null;
  syncedOption?: RoutingOptionItem | null;
  source?: "live" | "auto";
  theme?: "light" | "dark";
  view?: "3d" | "2d";
  follow?: boolean;
  heightClass?: string;
  showTelemetryBar?: boolean;
  showExternalLink?: boolean;
  onTelemetryUpdate?: (vehicle: GpsBusTelemetryVehicle | null) => void;
  onPassengerProgress?: (progress: GpsBusPassengerProgress | null) => void;
  onSelectStopFromEmbed?: (stop: GpsBusStopSelection) => void;
  onSelectRouteFromEmbed?: (route: GpsBusRouteSelection) => void;
}

export function GpsBusEmbedFrame({
  tripId,
  vehicleCode,
  focusTripId,
  focusVehicleCode,
  boardStop,
  alightStop,
  ticketStatus,
  syncedOption = null,
  source = "live",
  theme = "light",
  view = "3d",
  follow,
  heightClass = "h-[520px]",
  showTelemetryBar = true,
  showExternalLink = false,
  onTelemetryUpdate,
  onPassengerProgress,
  onSelectStopFromEmbed,
  onSelectRouteFromEmbed,
}: GpsBusEmbedFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [latest, setLatest] = useState<GpsBusTelemetryVehicle | null>(null);
  const [progress, setProgress] = useState<GpsBusPassengerProgress | null>(null);
  const [vehicleCount, setVehicleCount] = useState<number>(0);

  const onTelemetryRef = useRef(onTelemetryUpdate);
  const onPassengerProgressRef = useRef(onPassengerProgress);
  const onSelectStopRef = useRef(onSelectStopFromEmbed);
  const onSelectRouteRef = useRef(onSelectRouteFromEmbed);
  const targetTripRef = useRef(tripId || focusTripId);
  const targetVehicleRef = useRef(vehicleCode || focusVehicleCode);
  onTelemetryRef.current = onTelemetryUpdate;
  onPassengerProgressRef.current = onPassengerProgress;
  onSelectStopRef.current = onSelectStopFromEmbed;
  onSelectRouteRef.current = onSelectRouteFromEmbed;
  targetTripRef.current = tripId || focusTripId;
  targetVehicleRef.current = vehicleCode || focusVehicleCode;

  const baseUrl = useMemo(() => getGpsBusBaseUrl(), []);
  const targetOrigin = useMemo(() => {
    try {
      return new URL(baseUrl).origin;
    } catch {
      return "*";
    }
  }, [baseUrl]);

  const iframeSrc = useMemo(() => {
    const params = new URLSearchParams({
      theme,
      view,
      follow: String(follow ?? Boolean(tripId || vehicleCode)),
    });
    if (source === "live") params.set("source", "live");
    if (tripId?.trim()) params.set("tripId", tripId.trim());
    if (vehicleCode?.trim()) params.set("vehicleCode", vehicleCode.trim());
    if (boardStop != null && boardStop >= 1) params.set("boardStop", String(boardStop));
    if (alightStop != null && alightStop >= 1) params.set("alightStop", String(alightStop));
    if (ticketStatus?.trim()) params.set("ticketStatus", ticketStatus.trim());
    return `${baseUrl}/embed?${params.toString()}`;
  }, [
    baseUrl,
    source,
    theme,
    view,
    follow,
    tripId,
    vehicleCode,
    boardStop,
    alightStop,
    ticketStatus,
  ]);

  const pushRouteSyncToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        {
          source: "fbus-parent",
          type: "FBUS_ROUTE_SYNC",
          optionLabel: syncedOption?.label ?? null,
          badge: syncedOption?.badge ?? null,
          boardingStopOrder: boardStop ?? null,
          alightingStopOrder: alightStop ?? null,
          ticketStatus: ticketStatus ?? null,
          focusTripId: focusTripId ?? null,
          focusVehicleCode: focusVehicleCode ?? null,
          legs: (syncedOption?.legs ?? []).map((leg) => ({
            mode: leg.mode,
            routeName: leg.routeName,
            fromName: leg.fromName,
            toName: leg.toName,
            boardingStopOrder: leg.boardingStopOrder,
            alightingStopOrder: leg.alightingStopOrder,
            durationMins: leg.durationMins,
            distanceKm: leg.distanceKm,
            path: leg.path ?? [],
            fullRoutePath: leg.fullRoutePath ?? null,
            fullRouteStops: leg.fullRouteStops ?? null,
          })),
        },
        targetOrigin,
      );
    } catch {
      // Ignore cross-origin timing error before iframe is ready
    }
  }, [
    syncedOption,
    boardStop,
    alightStop,
    ticketStatus,
    focusTripId,
    focusVehicleCode,
    targetOrigin,
  ]);

  useEffect(() => {
    setLatest(null);
    setProgress(null);
    setVehicleCount(0);
  }, [iframeSrc]);

  useEffect(() => {
    pushRouteSyncToIframe();
    const timer = window.setTimeout(pushRouteSyncToIframe, 900);
    return () => window.clearTimeout(timer);
  }, [pushRouteSyncToIframe, iframeSrc]);

  useEffect(() => {
    if (targetOrigin === "*") return;

    const handleMessage = (event: MessageEvent<unknown>) => {
      if (event.origin !== targetOrigin) return;
      if (!event.data || typeof event.data !== "object") return;
      const raw = event.data as Record<string, unknown>;
      if (raw.source !== "gps-bus-embed") return;

      if (raw.type === "GPS_BUS_TELEMETRY_UPDATE" && Array.isArray(raw.vehicles)) {
        const vehicles = raw.vehicles as GpsBusTelemetryVehicle[];
        const primary = pickMatchingTelemetryVehicle(
          vehicles,
          targetTripRef.current,
          targetVehicleRef.current,
        );
        setLatest(primary);
        setVehicleCount(vehicles.length);
        onTelemetryRef.current?.(primary);
      } else if (
        raw.type === "GPS_BUS_PASSENGER_PROGRESS" &&
        raw.progress &&
        typeof raw.progress === "object"
      ) {
        const nextProgress = raw.progress as GpsBusPassengerProgress;
        const normTrip = targetTripRef.current?.trim();
        const normVeh = targetVehicleRef.current?.trim();
        const matchesTarget =
          (!normTrip && !normVeh) ||
          (normTrip && nextProgress.tripId === normTrip) ||
          (normVeh && nextProgress.vehicleCode === normVeh);
        if (!matchesTarget) return;
        setProgress(nextProgress);
        onPassengerProgressRef.current?.(nextProgress);
      } else if (
        raw.type === "GPS_BUS_STOP_SELECTED" &&
        typeof raw.locationId === "string" &&
        typeof raw.name === "string"
      ) {
        onSelectStopRef.current?.({
          locationId: raw.locationId,
          name: raw.name,
          lat: typeof raw.lat === "number" ? raw.lat : undefined,
          lng: typeof raw.lng === "number" ? raw.lng : undefined,
        });
      } else if (
        raw.type === "GPS_BUS_ROUTE_SELECTED" &&
        typeof raw.originLat === "number" &&
        typeof raw.originLng === "number" &&
        typeof raw.destLat === "number" &&
        typeof raw.destLng === "number"
      ) {
        onSelectRouteRef.current?.({
          tripId: typeof raw.tripId === "string" ? raw.tripId : "",
          routeCode: typeof raw.routeCode === "string" ? raw.routeCode : "",
          vehicleCode: typeof raw.vehicleCode === "string" ? raw.vehicleCode : "",
          originName: typeof raw.originName === "string" ? raw.originName : "",
          originLat: raw.originLat,
          originLng: raw.originLng,
          destName: typeof raw.destName === "string" ? raw.destName : "",
          destLat: raw.destLat,
          destLng: raw.destLng,
        });
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [targetOrigin]);

  const isWaitingTicket = ticketStatus?.toUpperCase() === "CONFIRMED";
  const arrivalText = useMemo(() => {
    if (progress) {
      if (isWaitingTicket && progress.etaToBoardSec != null) {
        if (progress.dispatchPhase === "STAGING_AT_ORIGIN" && progress.secondsUntilDeparture != null) {
          const mins = Math.max(1, Math.ceil(progress.secondsUntilDeparture / 60));
          return `Xe đang chờ tại trạm · Khởi hành sau ~${mins} phút`;
        }
        if (progress.etaToBoardSec < 60) return "Xe sắp tới trạm đón";
        return `Khoảng ${Math.max(1, Math.round(progress.etaToBoardSec / 60))} phút tới trạm đón`;
      }
      if (!isWaitingTicket && progress.distanceToAlightMeters != null) {
        if (progress.hasArrivedAtAlight) return "Đã đến điểm xuống";
        if (progress.isApproachingAlight) {
          return `Sắp đến điểm đến (còn ~${progress.distanceToAlightMeters}m)`;
        }
        if (progress.etaToAlightSec != null) {
          return progress.etaToAlightSec < 60
            ? "Sắp đến điểm xuống"
            : `Khoảng ${Math.max(1, Math.round(progress.etaToAlightSec / 60))} phút tới điểm xuống`;
        }
      }
    }
    return formatArrivalMinutes(latest?.etaToNextStopSec ?? null);
  }, [progress, isWaitingTicket, latest?.etaToNextStopSec]);

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <iframe
          ref={iframeRef}
          key={iframeSrc}
          src={iframeSrc}
          onLoad={pushRouteSyncToIframe}
          title="Bản đồ 3D theo dõi xe F-BUS trực tuyến"
          className={`block w-full border-0 ${heightClass}`}
          loading="lazy"
          allow="fullscreen"
        />
      </div>

      {showTelemetryBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          {latest ? (
            <div className="flex flex-wrap items-center gap-2 font-medium">
              <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                <Radio className="h-3 w-3 animate-pulse" aria-hidden="true" />
                Xe {latest.vehicleCode}
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700">
                <Gauge className="h-3 w-3 text-slate-400" aria-hidden="true" />
                {Math.round(latest.speedKmh)} km/h
              </span>
              {arrivalText && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="font-semibold text-[#F37021]">{arrivalText}</span>
                </>
              )}
              {vehicleCount > 1 && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span>{vehicleCount} xe trong đoàn</span>
                </>
              )}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <Radio className="h-3 w-3 text-[#F37021]" aria-hidden="true" />
              Đang đồng bộ vị trí xe trực tuyến...
            </span>
          )}

          {showExternalLink && (
            <a
              href={baseUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[#F37021] hover:underline"
            >
              <span>Mở bản đồ đầy đủ</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}
