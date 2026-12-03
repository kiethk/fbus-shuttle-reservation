---
title: LiveFleetPanel uses gps-bus-xi for 2D/3D sync and locks Coordinator scope
author: Kiethk
date: 2026-12-03
branch: dev
id: l-c3ac5b20
scope: repo
status: active
src: agent
touches:
  - frontend/src/components/ops/LiveFleetPanel.tsx
  - presentation/index.html
  - presentation/src/components/ArchitectureSection.tsx
  - presentation/src/components/HeroContextSection.tsx
  - presentation/src/components/Navbar.tsx
  - presentation/src/components/TeamSection.tsx
  - presentation/src/data/architectureData.ts
  - presentation/src/data/contextData.ts
  - presentation/src/data/demoData.ts
  - presentation/src/data/swimlaneData.ts
---

## Decided
- In `LiveFleetPanel.tsx`, `gps-bus-xi` (via `/api/gps-proxy` and `GPS_BUS_TELEMETRY_UPDATE`) is the authoritative source for coordinates, speed, fuel, stop order, and alerts on both 2D and 3D views.
- Coordinator panels pass `allowedVehicleCodes` to restrict `displayedTrips`, synthetic standby entries, and `3D Live` follow focus strictly to assigned buses, with `showExternalLink={false}` preventing access to the unfiltered fleet map.

## Tried and ruled out
- Letting backend `telemetryUpdatedAt` override `gps-bus-xi` coordinates or showing `Xem toàn đoàn` to Coordinators: caused 2D/3D coordinate drift and exposed all 20 fleet buses instead of only assigned vehicles.
