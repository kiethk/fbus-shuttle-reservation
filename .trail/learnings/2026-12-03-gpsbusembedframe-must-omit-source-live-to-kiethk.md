---
title: GpsBusEmbedFrame must omit source=live to stay synced with /api/fleet/state
author: Kiethk
date: 2026-12-03
branch: dev
id: l-8891898e
scope: repo
status: active
src: agent
touches:
  - frontend/src/components/map/GpsBusEmbedFrame.tsx
  - frontend/src/components/tickets/ActiveRide3DPanel.tsx
  - frontend/src/components/tickets/TrackBusModal.tsx
  - presentation/index.html
  - presentation/src/components/ArchitectureSection.tsx
  - presentation/src/components/HeroContextSection.tsx
  - presentation/src/components/Navbar.tsx
  - presentation/src/components/TeamSection.tsx
  - presentation/src/data/architectureData.ts
  - presentation/src/data/contextData.ts
---

## Decided
- Default `GpsBusEmbedFrame.tsx` `source` to `"auto"` (and pass `source="auto"` in `ActiveRide3DPanel.tsx` and `TrackBusModal.tsx`) so `gps-bus-xi` `/embed` queries `/api/fleet/state` — the same 20-vehicle live snapshot shown on the main GPS map and polled by `/api/gps-proxy`.

## Tried and ruled out
- Passing `source="live"` to `gps-bus-xi` `/embed`: forces `/api/fleet/state?source=live` (`storage=fbus-live`), which serves a stale 18-vehicle cache frozen at DB `totalDistanceKm` (e.g. `9.5/9.5` for `Xe 01`, `3.5/3.5` for `Xe 17`) out of sync with `/api/fleet/state`.
