import type { LiveFleetTripItem } from "@/types/student";

/**
 * Keeps at most one telemetry entry per physical vehicleCode so stacked trips
 * in the active window never render overlapping badges or inflate live counts.
 */
export function dedupeLiveTripsByVehicle(
  trips: LiveFleetTripItem[],
): LiveFleetTripItem[] {
  const byVehicle = new Map<string, LiveFleetTripItem>();
  const nowMs = Date.now();

  for (const trip of trips) {
    const key = (trip.vehicleCode || trip.tripId).trim();
    const existing = byVehicle.get(key);
    if (!existing) {
      byVehicle.set(key, trip);
      continue;
    }

    if (trip.hasLiveTelemetry !== existing.hasLiveTelemetry) {
      if (trip.hasLiveTelemetry) byVehicle.set(key, trip);
      continue;
    }

    const tripTs = trip.telemetryUpdatedAt ? Date.parse(trip.telemetryUpdatedAt) : 0;
    const existingTs = existing.telemetryUpdatedAt ? Date.parse(existing.telemetryUpdatedAt) : 0;
    if (tripTs !== existingTs) {
      if (tripTs > existingTs) byVehicle.set(key, trip);
      continue;
    }

    const tripDiff = Math.abs(Date.parse(trip.departureTime) - nowMs);
    const existingDiff = Math.abs(Date.parse(existing.departureTime) - nowMs);
    if (tripDiff < existingDiff) {
      byVehicle.set(key, trip);
    }
  }

  return Array.from(byVehicle.values());
}
