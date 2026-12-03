"use client";

import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Gauge, Radio } from "lucide-react";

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

interface GpsBusTelemetryMessage {
  source: "gps-bus-embed";
  type: "GPS_BUS_TELEMETRY_UPDATE";
  timestamp: string;
  vehicles: GpsBusTelemetryVehicle[];
}

export const DEFAULT_GPS_BUS_URL = "https://gps-bus-xi.vercel.app";

export function getGpsBusBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_GPS_BUS_URL?.trim();
  return (configured || DEFAULT_GPS_BUS_URL).replace(/\/+$/, "");
}

function formatArrivalMinutes(seconds: number | null): string | null {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds < 60) return "Sắp tới trạm";
  return `Khoảng ${Math.max(1, Math.round(seconds / 60))} phút tới trạm kế`;
}

export interface GpsBusEmbedFrameProps {
  tripId?: string | null;
  vehicleCode?: string | null;
  theme?: "light" | "dark";
  view?: "3d" | "2d";
  follow?: boolean;
  heightClass?: string;
  showTelemetryBar?: boolean;
  showExternalLink?: boolean;
  onTelemetryUpdate?: (vehicle: GpsBusTelemetryVehicle | null) => void;
}

export function GpsBusEmbedFrame({
  tripId,
  vehicleCode,
  theme = "light",
  view = "3d",
  follow,
  heightClass = "h-[520px]",
  showTelemetryBar = true,
  showExternalLink = false,
  onTelemetryUpdate,
}: GpsBusEmbedFrameProps) {
  const [latest, setLatest] = useState<GpsBusTelemetryVehicle | null>(null);
  const [vehicleCount, setVehicleCount] = useState<number>(0);

  const baseUrl = useMemo(() => getGpsBusBaseUrl(), []);

  const iframeSrc = useMemo(() => {
    const params = new URLSearchParams({
      theme,
      view,
      follow: String(follow ?? Boolean(tripId || vehicleCode)),
    });
    if (tripId?.trim()) params.set("tripId", tripId.trim());
    if (vehicleCode?.trim()) params.set("vehicleCode", vehicleCode.trim());
    return `${baseUrl}/embed?${params.toString()}`;
  }, [baseUrl, theme, view, follow, tripId, vehicleCode]);

  useEffect(() => {
    setLatest(null);
    setVehicleCount(0);
  }, [iframeSrc]);

  useEffect(() => {
    let allowedOrigin: string;
    try {
      allowedOrigin = new URL(baseUrl).origin;
    } catch {
      return;
    }

    const handleMessage = (event: MessageEvent<unknown>) => {
      if (event.origin !== allowedOrigin) return;
      const data = event.data as Partial<GpsBusTelemetryMessage> | null;
      if (
        !data ||
        data.source !== "gps-bus-embed" ||
        data.type !== "GPS_BUS_TELEMETRY_UPDATE" ||
        !Array.isArray(data.vehicles)
      ) {
        return;
      }
      const primary = data.vehicles[0] ?? null;
      setLatest(primary);
      setVehicleCount(data.vehicles.length);
      onTelemetryUpdate?.(primary);
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [baseUrl, onTelemetryUpdate]);

  const arrivalText = formatArrivalMinutes(latest?.etaToNextStopSec ?? null);

  return (
    <div className="space-y-2">
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <iframe
          key={iframeSrc}
          src={iframeSrc}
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
              Đang kết nối tín hiệu vị trí xe trực tuyến...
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
