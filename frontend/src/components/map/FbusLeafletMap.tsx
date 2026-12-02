"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import type { LiveFleetTripItem, LocationItem, RoutingOptionItem } from "@/types/student";

// Strict HCMC / Thu Duc bounds (~22km around FPTU Campus) — prevents zooming out to East Sea
const HCMC_CENTER: [number, number] = [10.835, 106.775];
const HCMC_BOUNDS: L.LatLngBoundsExpression = [
  [10.70, 106.62],
  [10.95, 106.92],
];

export interface FbusLeafletMapProps {
  locations: LocationItem[];
  liveTrips: LiveFleetTripItem[];
  selectedOption?: RoutingOptionItem | null;
  userPin?: { lat: number; lng: number } | null;
  destPin?: { lat: number; lng: number } | null;
  pinSelectMode?: boolean;
  onMapClickPin?: (lat: number, lng: number) => void;
  onDragOriginPin?: (lat: number, lng: number) => void;
  onDragDestPin?: (lat: number, lng: number) => void;
  heightClass?: string;
}

function makeStopIcon(kind?: string) {
  const isCampus = kind === "CAMPUS";
  const isMetro = kind === "METRO_STATION";
  if (isCampus) {
    return L.divIcon({
      className: "fbus-stop-icon",
      html: `<div style="width:24px;height:24px;border-radius:9999px;background:#EA580C;color:#fff;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.22);">FPT</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });
  }
  const color = isMetro ? "#0891B2" : "#2563EB";
  return L.divIcon({
    className: "fbus-stop-icon",
    html: `<div style="width:10px;height:10px;border-radius:9999px;background:#fff;border:2.5px solid ${color};box-shadow:0 1px 3px rgba(15,23,42,0.2);"></div>`,
    iconSize: [10, 10],
    iconAnchor: [5, 5],
  });
}

function makeRouteStopDot(color: string, active: boolean) {
  const size = active ? 11 : 8;
  const opacity = active ? 1 : 0.55;
  return L.divIcon({
    className: "fbus-route-dot",
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:#fff;border:2.5px solid ${color};opacity:${opacity};box-shadow:0 1px 3px rgba(15,23,42,0.22);"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function makeEndpointBadge(label: string, bg: string) {
  return L.divIcon({
    className: "fbus-endpoint-badge",
    html: `<div style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:9999px;background:${bg};color:#fff;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.24);white-space:nowrap;transform:translate(-50%,-125%);">${label}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function makeBusIcon(vehicleCode: string, trafficJam: boolean, lowFuel: boolean, hasLive: boolean) {
  const bg = trafficJam || lowFuel ? "#DC2626" : hasLive ? "#0F172A" : "#475569";
  const ring = hasLive ? "0 0 0 4px rgba(37,99,235,0.28)" : "0 2px 6px rgba(15,23,42,0.22)";
  return L.divIcon({
    className: "fbus-vehicle-icon",
    html: `<div style="padding:3px 7px;border-radius:10px;background:${bg};color:#fff;font-size:11px;font-weight:800;border:2px solid #fff;box-shadow:${ring};white-space:nowrap;">Xe ${vehicleCode}</div>`,
    iconSize: [48, 24],
    iconAnchor: [24, 12],
  });
}

function makeUserPinIcon() {
  return L.divIcon({
    className: "fbus-user-pin",
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#EA580C;color:#fff;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 0 0 5px rgba(234,88,12,0.28);">BẠN</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function makeDestPinIcon() {
  return L.divIcon({
    className: "fbus-dest-pin",
    html: `<div style="width:30px;height:30px;border-radius:9999px;background:#0F172A;color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;border:3px solid #fff;box-shadow:0 0 0 5px rgba(15,23,42,0.25);">ĐÍCH</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

// In-memory cache of OSRM road geometries so switching between 3 route cards is instant
const osrmGeometryCache = new Map<string, [number, number][]>();

async function fetchRoadGeometry(
  profile: "driving" | "foot",
  points: { lat: number; lng: number }[],
): Promise<[number, number][]> {
  const fallback: [number, number][] = points.map((p) => [p.lat, p.lng]);
  if (points.length < 2) return fallback;

  const coordStr = points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const cacheKey = `${profile}:${coordStr}`;
  const cached = osrmGeometryCache.get(cacheKey);
  if (cached) return cached;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4500);
    const url = `https://router.project-osrm.org/route/v1/${profile}/${coordStr}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return fallback;

    const data = (await res.json()) as {
      code?: string;
      routes?: { geometry?: { coordinates?: [number, number][] } }[];
    };
    const coords = data.routes?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return fallback;

    const latlngs: [number, number][] = coords.map(([lng, lat]) => [lat, lng]);
    osrmGeometryCache.set(cacheKey, latlngs);
    return latlngs;
  } catch {
    return fallback;
  }
}

export function FbusLeafletMap({
  locations,
  liveTrips,
  selectedOption,
  userPin,
  destPin,
  pinSelectMode = false,
  onMapClickPin,
  onDragOriginPin,
  onDragDestPin,
  heightClass = "h-[480px]",
}: FbusLeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const stopsLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const fleetLayerRef = useRef<L.LayerGroup | null>(null);
  const pinLayerRef = useRef<L.LayerGroup | null>(null);
  const clickHandlerRef = useRef(onMapClickPin);
  const dragOriginRef = useRef(onDragOriginPin);
  const dragDestRef = useRef(onDragDestPin);
  const pinModeRef = useRef(pinSelectMode);

  clickHandlerRef.current = onMapClickPin;
  dragOriginRef.current = onDragOriginPin;
  dragDestRef.current = onDragDestPin;
  pinModeRef.current = pinSelectMode;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: HCMC_CENTER,
      zoom: 12,
      minZoom: 12,
      maxZoom: 18,
      maxBounds: HCMC_BOUNDS,
      maxBoundsViscosity: 1.0,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      minZoom: 12,
      maxZoom: 18,
    }).addTo(map);

    window.setTimeout(() => {
      map.invalidateSize();
    }, 200);

    stopsLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    fleetLayerRef.current = L.layerGroup().addTo(map);
    pinLayerRef.current = L.layerGroup().addTo(map);

    map.on("click", (e: L.LeafletMouseEvent) => {
      if (clickHandlerRef.current) {
        clickHandlerRef.current(
          Number(e.latlng.lat.toFixed(5)),
          Number(e.latlng.lng.toFixed(5)),
        );
      }
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Draw background stops ONLY when no route is selected (keeps active MultiGo route view clean & uncluttered)
  useEffect(() => {
    const layer = stopsLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (selectedOption && selectedOption.legs.length > 0) return;

    for (const loc of locations) {
      if (loc.lat == null || loc.lng == null) continue;
      L.marker([loc.lat, loc.lng], { icon: makeStopIcon(loc.kind) })
        .bindPopup(
          `<div style="font-size:12px"><strong>${loc.name}</strong><br/><span style="color:#475569">${loc.kind === "METRO_STATION" ? "Ga Metro Tuyến 1" : loc.kind === "CAMPUS" ? "Trung tâm FPTU Campus" : "Trạm đón F-BUS"}</span></div>`,
        )
        .addTo(layer);
    }
  }, [locations, selectedOption]);

  // Draw MultiGo-style full route line (soft translucent) + active riding segment (bold) + clean stop dots
  useEffect(() => {
    const layer = routeLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();
    if (!selectedOption || selectedOption.legs.length === 0) return;

    let cancelled = false;

    async function drawLegs() {
      if (!layer || !map || !selectedOption) return;
      const resolvedLegs = await Promise.all(
        selectedOption.legs.map(async (leg) => {
          const isMetro = leg.mode === "METRO";
          const profile = leg.mode === "WALK" ? "foot" : "driving";

          const activeLatLngs =
            !leg.path || leg.path.length < 2
              ? ([] as [number, number][])
              : isMetro
                ? leg.path.map((p) => [p.lat, p.lng] as [number, number])
                : await fetchRoadGeometry(profile, leg.path);

          const fullLatLngs =
            !leg.fullRoutePath || leg.fullRoutePath.length < 2
              ? ([] as [number, number][])
              : isMetro
                ? leg.fullRoutePath.map((p) => [p.lat, p.lng] as [number, number])
                : await fetchRoadGeometry("driving", leg.fullRoutePath);

          return { leg, activeLatLngs, fullLatLngs };
        }),
      );

      if (cancelled) return;
      layer.clearLayers();

      const fitPoints: L.LatLngExpression[] = [];

      for (const { leg, activeLatLngs, fullLatLngs } of resolvedLegs) {
        const isWalk = leg.mode === "WALK";
        const isMetro = leg.mode === "METRO";
        const lineColor = isWalk ? "#64748B" : isMetro ? "#0891B2" : "#2563EB";

        // 1. Full route line in soft translucent stroke (so student sees the entire route line like MultiGo)
        if (fullLatLngs.length >= 2) {
          L.polyline(fullLatLngs, {
            color: lineColor,
            weight: 4,
            opacity: 0.28,
          }).addTo(layer);

          for (const stopCoord of leg.fullRoutePath ?? []) {
            L.marker([stopCoord.lat, stopCoord.lng], {
              icon: makeRouteStopDot(lineColor, false),
              interactive: false,
            }).addTo(layer);
          }
        }

        // 2. Active segment (boarding -> alighting) in bold crisp stroke
        if (activeLatLngs.length >= 2) {
          fitPoints.push(...activeLatLngs);
          L.polyline(activeLatLngs, {
            color: lineColor,
            weight: isWalk ? 4 : 6,
            opacity: 0.96,
            dashArray: isWalk ? "5 7" : undefined,
          })
            .bindPopup(
              `<div style="font-size:12px"><strong>${leg.routeName}</strong><br/>${leg.fromName} → ${leg.toName} (${leg.durationMins} phút · ${leg.distanceKm} km)</div>`,
            )
            .addTo(layer);

          for (const stopCoord of leg.path ?? []) {
            L.marker([stopCoord.lat, stopCoord.lng], {
              icon: makeRouteStopDot(lineColor, true),
              interactive: false,
              zIndexOffset: 200,
            }).addTo(layer);
          }
        }
      }

      // 3. Highlight clear Boarding & Alighting endpoint pills
      const firstLeg = selectedOption.legs[0];
      const lastLeg = selectedOption.legs[selectedOption.legs.length - 1];
      const firstCoord = firstLeg?.path?.[0];
      const lastCoord = lastLeg?.path?.[lastLeg.path.length - 1];

      if (firstCoord) {
        L.marker([firstCoord.lat, firstCoord.lng], {
          icon: makeEndpointBadge(`Lên: ${firstLeg.fromName}`, "#2563EB"),
          interactive: false,
          zIndexOffset: 600,
        }).addTo(layer);
      }
      if (lastCoord) {
        L.marker([lastCoord.lat, lastCoord.lng], {
          icon: makeEndpointBadge(`Xuống: ${lastLeg.toName}`, "#EA580C"),
          interactive: false,
          zIndexOffset: 600,
        }).addTo(layer);
      }

      if (fitPoints.length >= 2) {
        map.fitBounds(L.latLngBounds(fitPoints), { padding: [48, 48], maxZoom: 15 });
      }
    }

    void drawLegs();
    return () => {
      cancelled = true;
    };
  }, [selectedOption]);

  // Draw live fleet markers (only buses actively sending GPS so parked buses never cover station/Metro icons)
  useEffect(() => {
    const layer = fleetLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const trip of liveTrips) {
      if (!trip.hasLiveTelemetry || trip.lat == null || trip.lng == null) continue;
      const statusText = trip.trafficJam
        ? "Cảnh báo: Kẹt xe"
        : trip.lowFuel
          ? "Cảnh báo: Sắp hết xăng"
          : "Đang phát GPS Live";
      L.marker([trip.lat, trip.lng], {
        icon: makeBusIcon(trip.vehicleCode, trip.trafficJam, trip.lowFuel, trip.hasLiveTelemetry),
        zIndexOffset: 500,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45"><strong>Xe ${trip.vehicleCode} · ${trip.routeCode}</strong><br/>${trip.routeName}<br/>Tốc độ: <b>${trip.speedKmh != null ? Math.round(trip.speedKmh) + " km/h" : "Chưa chạy"}</b> · Xăng: <b>${trip.fuelLevelPct != null ? Math.round(trip.fuelLevelPct) + "%" : "--"}</b><br/><span style="color:${trip.trafficJam || trip.lowFuel ? "#DC2626" : "#2563EB"};font-weight:700">${statusText}</span></div>`,
        )
        .addTo(layer);
    }
  }, [liveTrips]);

  // Draw origin & destination GPS / clicked pins
  useEffect(() => {
    const layer = pinLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (userPin) {
      L.marker([userPin.lat, userPin.lng], {
        icon: makeUserPinIcon(),
        draggable: true,
        zIndexOffset: 900,
      })
        .on("dragend", (ev) => {
          const pos = (ev.target as L.Marker).getLatLng();
          const lat = Number(pos.lat.toFixed(5));
          const lng = Number(pos.lng.toFixed(5));
          if (dragOriginRef.current) dragOriginRef.current(lat, lng);
          else if (clickHandlerRef.current) clickHandlerRef.current(lat, lng);
        })
        .bindPopup("Vị trí xuất phát của bạn (có thể kéo thả ghim)")
        .addTo(layer);
    }
    if (destPin) {
      L.marker([destPin.lat, destPin.lng], {
        icon: makeDestPinIcon(),
        draggable: true,
        zIndexOffset: 900,
      })
        .on("dragend", (ev) => {
          const pos = (ev.target as L.Marker).getLatLng();
          const lat = Number(pos.lat.toFixed(5));
          const lng = Number(pos.lng.toFixed(5));
          if (dragDestRef.current) dragDestRef.current(lat, lng);
        })
        .bindPopup("Điểm đến đã ghim (có thể kéo thả ghim)")
        .addTo(layer);
    }
  }, [userPin, destPin]);

  // Toggle cursor via inline style so React never overwrites Leaflet's `leaflet-container` className on containerRef
  useEffect(() => {
    if (!containerRef.current) return;
    containerRef.current.style.cursor = pinSelectMode ? "crosshair" : "";
  }, [pinSelectMode]);

  return (
    <div className="fbus-multigo-map relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
      <div
        ref={containerRef}
        className={`w-full ${heightClass}`}
      />
    </div>
  );
}
