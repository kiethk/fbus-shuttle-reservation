---
title: "GPS telemetry currentStopOrder is target stop, not arrived stop"
author: Kiethk
date: 2026-12-03
branch: dev
id: l-9706e188
scope: repo
status: active
src: agent
touches:
  - frontend/src/app/api/gps-proxy/route.ts
  - frontend/src/components/map/GpsBusEmbedFrame.tsx
  - frontend/src/components/ops/LiveFleetPanel.tsx
  - frontend/src/components/tickets/ActiveRide3DPanel.tsx
  - presentation/index.html
  - presentation/src/components/ArchitectureSection.tsx
  - presentation/src/components/HeroContextSection.tsx
  - presentation/src/components/Navbar.tsx
  - presentation/src/components/TeamSection.tsx
  - presentation/src/data/architectureData.ts
---

## Decided
- In `ActiveRide3DPanel.tsx` and `GpsBusEmbedFrame.tsx`, match `GPS_BUS_TELEMETRY_UPDATE` and `GPS_BUS_PASSENGER_PROGRESS` strictly by `tripId`/`vehicleCode`, and trust `progress.hasArrivedAtAlight` / `distanceToAlightMeters <= 500` instead of `alightingStopOrder - telemetry.currentStopOrder <= 0`.
- In `LiveFleetPanel.tsx` and `frontend/src/app/api/gps-proxy/route.ts`, preserve `telemetryUpdatedAt` from `gps.updatedAtMs`, allow 8s proxy timeout, and merge stopped/staging GPS states rather than dropping non-RUNNING vehicles.

## Tried and ruled out
- Inferring arrival from `alightingStopOrder - telemetry.currentStopOrder <= 0` or approaching from `stopsRemaining === 1`: `gps-bus-xi` sets `currentStopOrder` to the target stop (e.g. `2` on 2-stop `FB-04-IN`) as soon as the bus leaves stop 1, firing the arrival modal immediately upon departure.
