"use client";

import { useEffect, useRef, useState } from "react";
import { Box, Layers } from "lucide-react";
import * as maplibregl from "maplibre-gl";
import { applyVietnamMapOverlay } from "@/lib/vietnamMapOverlay";
import type { LiveFleetTripItem, LocationItem, RoutingOptionItem } from "@/types/student";

// Strict HCMC / Thu Duc service bounds (~22km around FPTU Campus) — prevents panning outside F-BUS area
const HCMC_CENTER: [number, number] = [106.775, 10.835];
const HCMC_MAX_BOUNDS: [[number, number], [number, number]] = [
  [106.62, 10.70],
  [106.92, 10.95],
];
const OPENFREEMAP_POSITRON_STYLE = "https://tiles.openfreemap.org/styles/positron";

const BUILDINGS_3D_LAYER_ID = "fbus-buildings-3d";
const ROUTE_FULL_SOURCE_ID = "fbus-route-full-source";
const ROUTE_ACTIVE_SOURCE_ID = "fbus-route-active-source";
const ROUTE_WALK_SOURCE_ID = "fbus-route-walk-source";
const ROUTE_FULL_LAYER_ID = "fbus-route-full-layer";
const ROUTE_ACTIVE_CASING_LAYER_ID = "fbus-route-active-casing";
const ROUTE_ACTIVE_LAYER_ID = "fbus-route-active-layer";
const ROUTE_WALK_LAYER_ID = "fbus-route-walk-layer";

let maplibreWorkerConfigured = false;

function ensureMapLibreWorkerUrl(): void {
  if (maplibreWorkerConfigured || typeof window === "undefined") return;
  try {
    const workerUrl = new URL(
      "maplibre-gl/dist/maplibre-gl-worker.mjs",
      import.meta.url,
    ).toString();
    maplibregl.setWorkerUrl(workerUrl);
    maplibreWorkerConfigured = true;
  } catch {
    // Fallback to default worker resolution
  }
}

export interface FbusMapProps {
  locations: LocationItem[];
  liveTrips: LiveFleetTripItem[];
  selectedOption?: RoutingOptionItem | null;
  previewTrip?: LiveFleetTripItem | null;
  userPin?: { lat: number; lng: number } | null;
  destPin?: { lat: number; lng: number } | null;
  pinSelectMode?: boolean;
  onMapClickPin?: (lat: number, lng: number) => void;
  onDragOriginPin?: (lat: number, lng: number) => void;
  onDragDestPin?: (lat: number, lng: number) => void;
  onSelectStopFromMap?: (locationId: string) => void;
  heightClass?: string;
}

// In-memory cache of OSRM road geometries in MapLibre [lng, lat] order
const osrmGeometryCache = new Map<string, [number, number][]>();

async function fetchRoadGeometryLngLat(
  profile: "driving" | "foot",
  points: { lat: number; lng: number }[],
): Promise<[number, number][]> {
  const fallback: [number, number][] = points.map((p) => [p.lng, p.lat]);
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
      routes?: { geometry?: { coordinates?: [number, number][] } }[];
    };
    const coords = data.routes?.[0]?.geometry?.coordinates;
    if (!coords || coords.length < 2) return fallback;

    osrmGeometryCache.set(cacheKey, coords);
    return coords;
  } catch {
    return fallback;
  }
}

interface LineFeature {
  type: "Feature";
  properties: { color: string; label?: string };
  geometry: { type: "LineString"; coordinates: [number, number][] };
}

interface LineFeatureCollection {
  type: "FeatureCollection";
  features: LineFeature[];
}

const EMPTY_FC: LineFeatureCollection = { type: "FeatureCollection", features: [] };

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// IMPORTANT: Never place `relative`, `flex`, or `transform` on the outer Marker root element
// (Tailwind v4 cascade rule). All visual styling lives on an inner <span>.
function createStopMarkerEl(kind: string | undefined, title: string): HTMLDivElement {
  const root = document.createElement("div");
  root.title = title;
  root.style.cursor = "pointer";

  const inner = document.createElement("span");
  if (kind === "CAMPUS") {
    inner.style.cssText =
      "display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:9999px;background:#F37021;color:#fff;font-size:9px;font-weight:800;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.28);";
    inner.textContent = "FPT";
  } else {
    const borderColor = kind === "METRO_STATION" ? "#0891B2" : "#2563EB";
    inner.style.cssText = `display:block;width:12px;height:12px;border-radius:9999px;background:#fff;border:2.5px solid ${borderColor};box-shadow:0 1px 4px rgba(15,23,42,0.25);`;
  }
  root.appendChild(inner);
  return root;
}

function createRouteStopDotEl(color: string, active: boolean, title: string): HTMLDivElement {
  const root = document.createElement("div");
  root.title = title;
  root.style.cursor = "pointer";

  const size = active ? 12 : 9;
  const opacity = active ? 1 : 0.6;
  const inner = document.createElement("span");
  inner.style.cssText = `display:block;width:${size}px;height:${size}px;border-radius:9999px;background:#fff;border:2.5px solid ${color};opacity:${opacity};box-shadow:0 1px 4px rgba(15,23,42,0.25);`;
  root.appendChild(inner);
  return root;
}

function createEndpointBadgeEl(label: string, bg: string): HTMLDivElement {
  const root = document.createElement("div");
  root.style.pointerEvents = "none";

  const inner = document.createElement("span");
  inner.style.cssText = `display:inline-flex;align-items:center;padding:3px 9px;border-radius:9999px;background:${bg};color:#fff;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 8px rgba(15,23,42,0.26);white-space:nowrap;`;
  inner.textContent = label;
  root.appendChild(inner);
  return root;
}

function createBusMarkerEl(
  vehicleCode: string,
  trafficJam: boolean,
  lowFuel: boolean,
  hasLive: boolean,
): HTMLDivElement {
  const root = document.createElement("div");
  root.style.cursor = "pointer";

  const bg = trafficJam || lowFuel ? "#DC2626" : hasLive ? "#0F172A" : "#475569";
  const ring = hasLive
    ? "0 0 0 4px rgba(243,112,33,0.32), 0 2px 8px rgba(15,23,42,0.3)"
    : "0 2px 6px rgba(15,23,42,0.22)";

  const inner = document.createElement("span");
  inner.style.cssText = `display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:10px;background:${bg};color:#fff;font-size:11px;font-weight:800;border:2px solid #fff;box-shadow:${ring};white-space:nowrap;`;
  inner.textContent = `Xe ${vehicleCode}`;
  root.appendChild(inner);
  return root;
}

function createPinMarkerEl(text: string, bg: string, halo: string): HTMLDivElement {
  const root = document.createElement("div");
  root.style.cursor = "grab";

  const inner = document.createElement("span");
  inner.style.cssText = `display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${bg};color:#fff;font-size:10px;font-weight:800;border:3px solid #fff;box-shadow:0 0 0 5px ${halo};`;
  inner.textContent = text;
  root.appendChild(inner);
  return root;
}

function registerRouteLayers(map: maplibregl.Map): void {
  if (!map.getSource(ROUTE_FULL_SOURCE_ID)) {
    map.addSource(ROUTE_FULL_SOURCE_ID, { type: "geojson", data: EMPTY_FC });
  }
  if (!map.getSource(ROUTE_ACTIVE_SOURCE_ID)) {
    map.addSource(ROUTE_ACTIVE_SOURCE_ID, { type: "geojson", data: EMPTY_FC });
  }
  if (!map.getSource(ROUTE_WALK_SOURCE_ID)) {
    map.addSource(ROUTE_WALK_SOURCE_ID, { type: "geojson", data: EMPTY_FC });
  }

  if (!map.getLayer(ROUTE_FULL_LAYER_ID)) {
    map.addLayer({
      id: ROUTE_FULL_LAYER_ID,
      type: "line",
      source: ROUTE_FULL_SOURCE_ID,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": 4,
        "line-opacity": 0.32,
      },
    });
  }

  if (!map.getLayer(ROUTE_ACTIVE_CASING_LAYER_ID)) {
    map.addLayer({
      id: ROUTE_ACTIVE_CASING_LAYER_ID,
      type: "line",
      source: ROUTE_ACTIVE_SOURCE_ID,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#ffffff",
        "line-width": 8.5,
        "line-opacity": 0.9,
      },
    });
  }

  if (!map.getLayer(ROUTE_ACTIVE_LAYER_ID)) {
    map.addLayer({
      id: ROUTE_ACTIVE_LAYER_ID,
      type: "line",
      source: ROUTE_ACTIVE_SOURCE_ID,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": 5.5,
        "line-opacity": 0.96,
      },
    });
  }

  if (!map.getLayer(ROUTE_WALK_LAYER_ID)) {
    map.addLayer({
      id: ROUTE_WALK_LAYER_ID,
      type: "line",
      source: ROUTE_WALK_SOURCE_ID,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#64748B",
        "line-width": 4,
        "line-opacity": 0.9,
        "line-dasharray": [1.5, 1.8],
      },
    });
  }
}

export function FbusMapLibreMap({
  locations,
  liveTrips,
  selectedOption,
  previewTrip,
  userPin,
  destPin,
  pinSelectMode = false,
  onMapClickPin,
  onDragOriginPin,
  onDragDestPin,
  onSelectStopFromMap,
  heightClass = "h-[480px]",
}: FbusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const [styleReady, setStyleReady] = useState(false);
  const [viewMode, setViewMode] = useState<"2d" | "3d">("2d");

  const stopMarkersRef = useRef<maplibregl.Marker[]>([]);
  const routeMarkersRef = useRef<maplibregl.Marker[]>([]);
  const fleetMarkersRef = useRef<maplibregl.Marker[]>([]);
  const pinMarkersRef = useRef<maplibregl.Marker[]>([]);

  const clickHandlerRef = useRef(onMapClickPin);
  const dragOriginRef = useRef(onDragOriginPin);
  const dragDestRef = useRef(onDragDestPin);
  const selectStopRef = useRef(onSelectStopFromMap);
  const pinModeRef = useRef(pinSelectMode);

  clickHandlerRef.current = onMapClickPin;
  dragOriginRef.current = onDragOriginPin;
  dragDestRef.current = onDragDestPin;
  selectStopRef.current = onSelectStopFromMap;
  pinModeRef.current = pinSelectMode;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    ensureMapLibreWorkerUrl();

    const map = new maplibregl.Map({
      container,
      style: OPENFREEMAP_POSITRON_STYLE,
      center: HCMC_CENTER,
      zoom: 12,
      minZoom: 11.5,
      maxZoom: 18,
      maxBounds: HCMC_MAX_BOUNDS,
      pitch: 0,
      bearing: 0,
      maxPitch: 64,
      dragRotate: true,
      pitchWithRotate: true,
      attributionControl: { compact: true },
    });

    map.addControl(
      new maplibregl.NavigationControl({ showCompass: true, showZoom: true, visualizePitch: true }),
      "top-left",
    );

    const handleStyleLoad = () => {
      applyVietnamMapOverlay(map);
      registerRouteLayers(map);
      setStyleReady(true);
    };

    map.on("style.load", handleStyleLoad);
    map.on("click", (e: maplibregl.MapMouseEvent) => {
      if (pinModeRef.current && clickHandlerRef.current) {
        clickHandlerRef.current(
          Number(e.lngLat.lat.toFixed(5)),
          Number(e.lngLat.lng.toFixed(5)),
        );
      }
    });

    mapRef.current = map;

    if (map.isStyleLoaded()) {
      handleStyleLoad();
    }

    return () => {
      stopMarkersRef.current.forEach((m) => m.remove());
      routeMarkersRef.current.forEach((m) => m.remove());
      fleetMarkersRef.current.forEach((m) => m.remove());
      pinMarkersRef.current.forEach((m) => m.remove());
      stopMarkersRef.current = [];
      routeMarkersRef.current = [];
      fleetMarkersRef.current = [];
      pinMarkersRef.current = [];
      map.off("style.load", handleStyleLoad);
      map.remove();
      mapRef.current = null;
      setStyleReady(false);
    };
  }, []);

  // Draw background stops ONLY when no route or preview trip is active
  useEffect(() => {
    stopMarkersRef.current.forEach((m) => m.remove());
    stopMarkersRef.current = [];

    const map = mapRef.current;
    if (!map || !styleReady) return;
    if ((selectedOption && selectedOption.legs.length > 0) || previewTrip) return;

    for (const loc of locations) {
      if (loc.lat == null || loc.lng == null) continue;
      const el = createStopMarkerEl(loc.kind, `${loc.name} · Bấm để chọn trạm lên`);
      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        if (selectStopRef.current && !pinModeRef.current) {
          selectStopRef.current(loc.id);
        }
      });

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([loc.lng, loc.lat])
        .addTo(map);
      stopMarkersRef.current.push(marker);
    }
  }, [locations, selectedOption, previewTrip, styleReady]);

  // Draw MultiGo-style full route (soft translucent) + active segment (bold) + clickable stop dots
  useEffect(() => {
    const activeMap = mapRef.current;
    if (!activeMap || !styleReady) return;

    let cancelled = false;

    const clearRouteGraphics = () => {
      routeMarkersRef.current.forEach((m) => m.remove());
      routeMarkersRef.current = [];
      (activeMap.getSource(ROUTE_FULL_SOURCE_ID) as maplibregl.GeoJSONSource | undefined)?.setData(
        EMPTY_FC,
      );
      (activeMap.getSource(ROUTE_ACTIVE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined)?.setData(
        EMPTY_FC,
      );
      (activeMap.getSource(ROUTE_WALK_SOURCE_ID) as maplibregl.GeoJSONSource | undefined)?.setData(
        EMPTY_FC,
      );
    };

    clearRouteGraphics();

    const fitCoordinates = (coords: [number, number][]) => {
      if (coords.length < 2) return;
      const bounds = new maplibregl.LngLatBounds(coords[0], coords[0]);
      for (const c of coords) bounds.extend(c);
      activeMap.fitBounds(bounds, { padding: 52, maxZoom: 15, duration: 450 });
    };

    async function drawPreviewTrip(targetMap: maplibregl.Map, trip: LiveFleetTripItem) {
      const validStops = (trip.stops ?? []).filter((s) => s.lat != null && s.lng != null);
      if (validStops.length < 2) return;
      const coords = await fetchRoadGeometryLngLat(
        "driving",
        validStops.map((s) => ({ lat: s.lat as number, lng: s.lng as number })),
      );
      if (cancelled || mapRef.current !== targetMap) return;

      const activeFc: LineFeatureCollection = {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: { color: "#2563EB", label: trip.routeName },
            geometry: { type: "LineString", coordinates: coords },
          },
        ],
      };
      (targetMap.getSource(ROUTE_ACTIVE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined)?.setData(
        activeFc,
      );

      for (const stop of validStops) {
        const dotEl = createRouteStopDotEl(
          "#2563EB",
          true,
          `${stop.name} · Bấm để chọn trạm lên`,
        );
        dotEl.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (selectStopRef.current && !pinModeRef.current) {
            selectStopRef.current(stop.locationId);
          }
        });
        routeMarkersRef.current.push(
          new maplibregl.Marker({ element: dotEl, anchor: "center" })
            .setLngLat([stop.lng as number, stop.lat as number])
            .addTo(targetMap),
        );
      }

      const first = validStops[0];
      const last = validStops[validStops.length - 1];
      routeMarkersRef.current.push(
        new maplibregl.Marker({
          element: createEndpointBadgeEl(`Đầu tuyến: ${first.name}`, "#2563EB"),
          anchor: "bottom",
          offset: [0, -10],
        })
          .setLngLat([first.lng as number, first.lat as number])
          .addTo(targetMap),
        new maplibregl.Marker({
          element: createEndpointBadgeEl(`Cuối tuyến: ${last.name}`, "#EA580C"),
          anchor: "bottom",
          offset: [0, -10],
        })
          .setLngLat([last.lng as number, last.lat as number])
          .addTo(targetMap),
      );

      fitCoordinates(coords);
    }

    async function drawSelectedLegs(targetMap: maplibregl.Map, option: RoutingOptionItem) {
      const resolvedLegs = await Promise.all(
        option.legs.map(async (leg) => {
          const isMetro = leg.mode === "METRO";
          const profile = leg.mode === "WALK" ? "foot" : "driving";

          const activeCoords: [number, number][] =
            !leg.path || leg.path.length < 2
              ? []
              : isMetro
                ? leg.path.map((p) => [p.lng, p.lat] as [number, number])
                : await fetchRoadGeometryLngLat(profile, leg.path);

          const fullCoords: [number, number][] =
            !leg.fullRoutePath || leg.fullRoutePath.length < 2
              ? []
              : isMetro
                ? leg.fullRoutePath.map((p) => [p.lng, p.lat] as [number, number])
                : await fetchRoadGeometryLngLat("driving", leg.fullRoutePath);

          return { leg, activeCoords, fullCoords };
        }),
      );

      if (cancelled || mapRef.current !== targetMap) return;

      const fullFeatures: LineFeature[] = [];
      const activeFeatures: LineFeature[] = [];
      const walkFeatures: LineFeature[] = [];
      const fitPoints: [number, number][] = [];

      for (const { leg, activeCoords, fullCoords } of resolvedLegs) {
        const isWalk = leg.mode === "WALK";
        const isMetro = leg.mode === "METRO";
        const lineColor = isWalk ? "#64748B" : isMetro ? "#0891B2" : "#2563EB";

        if (fullCoords.length >= 2) {
          fitPoints.push(...fullCoords);
          fullFeatures.push({
            type: "Feature",
            properties: { color: lineColor },
            geometry: { type: "LineString", coordinates: fullCoords },
          });
        }

        if (activeCoords.length >= 2) {
          fitPoints.push(...activeCoords);
          const feature: LineFeature = {
            type: "Feature",
            properties: { color: lineColor, label: leg.routeName },
            geometry: { type: "LineString", coordinates: activeCoords },
          };
          if (isWalk) {
            walkFeatures.push(feature);
          } else {
            activeFeatures.push(feature);
          }
        }

        const stopsToRender = leg.fullRouteStops ?? [];
        const boardOrder = leg.boardingStopOrder ?? -1;
        const alightOrder = leg.alightingStopOrder ?? -1;
        const minOrder = Math.min(boardOrder, alightOrder);
        const maxOrder = Math.max(boardOrder, alightOrder);

        for (const stop of stopsToRender) {
          const isOnActiveSegment =
            boardOrder > 0 &&
            alightOrder > 0 &&
            stop.stopOrder >= minOrder &&
            stop.stopOrder <= maxOrder;
          const dotEl = createRouteStopDotEl(
            lineColor,
            isOnActiveSegment,
            `${stop.name} · Bấm để chọn trạm lên`,
          );
          dotEl.addEventListener("click", (ev) => {
            ev.stopPropagation();
            if (selectStopRef.current && !pinModeRef.current) {
              selectStopRef.current(stop.locationId);
            }
          });
          routeMarkersRef.current.push(
            new maplibregl.Marker({ element: dotEl, anchor: "center" })
              .setLngLat([stop.lng, stop.lat])
              .addTo(targetMap),
          );
        }
      }

      (targetMap.getSource(ROUTE_FULL_SOURCE_ID) as maplibregl.GeoJSONSource | undefined)?.setData({
        type: "FeatureCollection",
        features: fullFeatures,
      });
      (targetMap.getSource(ROUTE_ACTIVE_SOURCE_ID) as maplibregl.GeoJSONSource | undefined)?.setData({
        type: "FeatureCollection",
        features: activeFeatures,
      });
      (targetMap.getSource(ROUTE_WALK_SOURCE_ID) as maplibregl.GeoJSONSource | undefined)?.setData({
        type: "FeatureCollection",
        features: walkFeatures,
      });

      const firstLeg = option.legs[0];
      const lastLeg = option.legs[option.legs.length - 1];
      const firstCoord = firstLeg?.path?.[0];
      const lastCoord = lastLeg?.path?.[lastLeg.path.length - 1];

      if (firstCoord) {
        routeMarkersRef.current.push(
          new maplibregl.Marker({
            element: createEndpointBadgeEl(`Lên: ${firstLeg.fromName}`, "#2563EB"),
            anchor: "bottom",
            offset: [0, -10],
          })
            .setLngLat([firstCoord.lng, firstCoord.lat])
            .addTo(targetMap),
        );
      }
      if (lastCoord) {
        routeMarkersRef.current.push(
          new maplibregl.Marker({
            element: createEndpointBadgeEl(`Xuống: ${lastLeg.toName}`, "#EA580C"),
            anchor: "bottom",
            offset: [0, -10],
          })
            .setLngLat([lastCoord.lng, lastCoord.lat])
            .addTo(targetMap),
        );
      }

      fitCoordinates(fitPoints);
    }

    if (previewTrip) {
      void drawPreviewTrip(activeMap, previewTrip);
    } else if (selectedOption && selectedOption.legs.length > 0) {
      void drawSelectedLegs(activeMap, selectedOption);
    }

    return () => {
      cancelled = true;
    };
  }, [selectedOption, previewTrip, styleReady]);

  // Draw live fleet markers (actively streaming GPS telemetry)
  useEffect(() => {
    fleetMarkersRef.current.forEach((m) => m.remove());
    fleetMarkersRef.current = [];

    const map = mapRef.current;
    if (!map || !styleReady) return;

    for (const trip of liveTrips) {
      if (!trip.hasLiveTelemetry || trip.lat == null || trip.lng == null) continue;
      const statusText = trip.trafficJam
        ? "Đang kẹt xe"
        : trip.lowFuel
          ? "Sắp hết nhiên liệu"
          : "Đang di chuyển trực tuyến";

      const popup = new maplibregl.Popup({ offset: 14, closeButton: false }).setHTML(
        `<div style="font-size:12px;line-height:1.45;color:#0F172A"><strong>Xe ${escapeHtml(trip.vehicleCode)}</strong><br/>${escapeHtml(trip.routeName)}<br/>Tốc độ: <b>${trip.speedKmh != null ? `${Math.round(trip.speedKmh)} km/h` : "Đang dừng"}</b> · Nhiên liệu: <b>${trip.fuelLevelPct != null ? `${Math.round(trip.fuelLevelPct)}%` : "--"}</b><br/><span style="color:${trip.trafficJam || trip.lowFuel ? "#DC2626" : "#2563EB"};font-weight:700">${statusText}</span></div>`,
      );

      const el = createBusMarkerEl(
        trip.vehicleCode,
        trip.trafficJam,
        trip.lowFuel,
        trip.hasLiveTelemetry,
      );
      el.addEventListener("click", (ev) => ev.stopPropagation());

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat([trip.lng, trip.lat])
        .setPopup(popup)
        .addTo(map);
      fleetMarkersRef.current.push(marker);
    }
  }, [liveTrips, styleReady]);

  // Draw draggable origin (BẠN) and destination (ĐÍCH) pins
  useEffect(() => {
    pinMarkersRef.current.forEach((m) => m.remove());
    pinMarkersRef.current = [];

    const map = mapRef.current;
    if (!map || !styleReady) return;

    if (userPin) {
      const marker = new maplibregl.Marker({
        element: createPinMarkerEl("BẠN", "#F37021", "rgba(243,112,33,0.28)"),
        draggable: true,
        anchor: "center",
      })
        .setLngLat([userPin.lng, userPin.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 16, closeButton: false }).setText(
            "Vị trí xuất phát của bạn (kéo thả để đổi)",
          ),
        )
        .addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLngLat();
        const lat = Number(pos.lat.toFixed(5));
        const lng = Number(pos.lng.toFixed(5));
        if (dragOriginRef.current) dragOriginRef.current(lat, lng);
        else if (clickHandlerRef.current) clickHandlerRef.current(lat, lng);
      });
      pinMarkersRef.current.push(marker);
    }

    if (destPin) {
      const marker = new maplibregl.Marker({
        element: createPinMarkerEl("ĐÍCH", "#0F172A", "rgba(15,23,42,0.24)"),
        draggable: true,
        anchor: "center",
      })
        .setLngLat([destPin.lng, destPin.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 16, closeButton: false }).setText(
            "Điểm đến đã ghim (kéo thả để đổi)",
          ),
        )
        .addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLngLat();
        const lat = Number(pos.lat.toFixed(5));
        const lng = Number(pos.lng.toFixed(5));
        if (dragDestRef.current) dragDestRef.current(lat, lng);
      });
      pinMarkersRef.current.push(marker);
    }
  }, [userPin, destPin, styleReady]);

  // Toggle 2D <-> 3D buildings & camera tilt right on the Dijkstra route finder map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReady) return;

    if (viewMode === "3d") {
      if (map.getSource("openmaptiles") && !map.getLayer(BUILDINGS_3D_LAYER_ID)) {
        const beforeId = map.getLayer(ROUTE_FULL_LAYER_ID) ? ROUTE_FULL_LAYER_ID : undefined;
        map.addLayer(
          {
            id: BUILDINGS_3D_LAYER_ID,
            type: "fill-extrusion",
            source: "openmaptiles",
            "source-layer": "building",
            minzoom: 13.5,
            paint: {
              "fill-extrusion-color": [
                "interpolate",
                ["linear"],
                ["coalesce", ["get", "render_height"], ["get", "height"], 10],
                0,
                "#e2e8f0",
                24,
                "#cbd5e1",
                60,
                "#94a3b8",
              ],
              "fill-extrusion-height": [
                "coalesce",
                ["get", "render_height"],
                ["get", "height"],
                10,
              ],
              "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
              "fill-extrusion-opacity": 0.72,
            },
          },
          beforeId,
        );
      }
      map.easeTo({
        pitch: 52,
        zoom: Math.max(map.getZoom(), 14.2),
        duration: 500,
      });
    } else {
      if (map.getLayer(BUILDINGS_3D_LAYER_ID)) {
        map.removeLayer(BUILDINGS_3D_LAYER_ID);
      }
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 450,
      });
    }
  }, [viewMode, styleReady]);

  // Toggle crosshair cursor when dropping origin/destination pins
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = pinSelectMode ? "crosshair" : "";
  }, [pinSelectMode, styleReady]);

  // Re-measure canvas whenever container toggles hidden -> visible (mobile tab switch)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        mapRef.current?.resize();
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="fbus-multigo-map relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
      <div
        ref={containerRef}
        className={`w-full ${heightClass}`}
        aria-label="Bản đồ tuyến và trạm F-BUS TP. Thủ Đức"
      />
      <button
        type="button"
        onClick={() => setViewMode((prev) => (prev === "2d" ? "3d" : "2d"))}
        aria-pressed={viewMode === "3d"}
        title={viewMode === "3d" ? "Chuyển về góc nhìn 2D" : "Xem tuyến & tòa nhà 3D"}
        className={`absolute right-3 top-3 z-10 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-extrabold shadow-md backdrop-blur-md transition ${
          viewMode === "3d"
            ? "border-[#F37021] bg-[#F37021] text-white hover:bg-[#DC5F14]"
            : "border-slate-200 bg-white/95 text-[#0F172A] hover:border-[#F37021] hover:text-[#F37021]"
        }`}
      >
        {viewMode === "3d" ? (
          <Box className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Layers className="h-3.5 w-3.5 text-[#F37021]" aria-hidden="true" />
        )}
        <span>{viewMode === "3d" ? "Đang xem 3D" : "Xem 3D"}</span>
      </button>
    </div>
  );
}
