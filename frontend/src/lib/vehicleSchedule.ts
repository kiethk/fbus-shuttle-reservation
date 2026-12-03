import { formatTimeVN } from "@/lib/format";
import type { CoordinatorTrip } from "@/types/coordinator";

export const SPARE_VEHICLE_CODES = new Set(["19", "20"]);
export const DEFAULT_TRIP_DURATION_MINS = 30;
export const TURNAROUND_BUFFER_MINS = 15;

export interface VehicleScheduleConflict {
  routeLabel: string;
  startHHMM: string;
  freeAfterHHMM: string;
}

export function isSpareVehicleCode(vehicleCode?: string | null): boolean {
  return Boolean(vehicleCode && SPARE_VEHICLE_CODES.has(vehicleCode.trim()));
}

export function findVehicleConflict(
  vehicleId: string,
  targetDatetimeValue: string,
  targetDurationMins: number,
  existingTrips: CoordinatorTrip[] | undefined,
  excludeTripId?: string | null,
): VehicleScheduleConflict | null {
  if (!existingTrips || existingTrips.length === 0 || !vehicleId || !targetDatetimeValue) {
    return null;
  }
  const startMs = new Date(targetDatetimeValue).getTime();
  if (Number.isNaN(startMs)) return null;

  const newEndMs = startMs + (targetDurationMins + TURNAROUND_BUFFER_MINS) * 60_000;

  for (const trip of existingTrips) {
    if (trip.status === "CANCELLED") continue;
    if (excludeTripId && trip.id === excludeTripId) continue;
    if (trip.vehicleId !== vehicleId) continue;

    const exStartMs = new Date(trip.departureTime).getTime();
    if (Number.isNaN(exStartMs)) continue;

    const exDur = trip.routeDurationMins ?? DEFAULT_TRIP_DURATION_MINS;
    const exEndMs = exStartMs + (exDur + TURNAROUND_BUFFER_MINS) * 60_000;

    if (startMs < exEndMs && exStartMs < newEndMs) {
      return {
        routeLabel: trip.routeCode ?? trip.origin.name,
        startHHMM: formatTimeVN(trip.departureTime),
        freeAfterHHMM: formatTimeVN(new Date(exEndMs).toISOString()),
      };
    }
  }

  return null;
}
