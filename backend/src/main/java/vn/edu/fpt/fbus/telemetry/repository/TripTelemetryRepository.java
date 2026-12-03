package vn.edu.fpt.fbus.telemetry.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.fpt.fbus.telemetry.entity.TripTelemetry;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface TripTelemetryRepository extends JpaRepository<TripTelemetry, UUID> {

    List<TripTelemetry> findAllByTripIdIn(Collection<UUID> tripIds);

    @Modifying
    @Query(value = """
        INSERT INTO trip_telemetry (
            trip_id, vehicle_code, lat, lng, speed_kmh, fuel_level_pct,
            current_stop_order, heading_deg, status, dispatch_phase,
            progress_km, total_distance_km, remaining_dwell_sec, updated_at
        ) VALUES (
            :tripId, :vehicleCode, :lat, :lng, :speedKmh, :fuelLevelPct,
            :currentStopOrder, :headingDeg, :status, :dispatchPhase,
            :progressKm, :totalDistanceKm, :remainingDwellSec, :updatedAt
        )
        ON CONFLICT (trip_id) DO UPDATE SET
            vehicle_code = EXCLUDED.vehicle_code,
            lat = EXCLUDED.lat,
            lng = EXCLUDED.lng,
            speed_kmh = EXCLUDED.speed_kmh,
            fuel_level_pct = EXCLUDED.fuel_level_pct,
            current_stop_order = EXCLUDED.current_stop_order,
            heading_deg = EXCLUDED.heading_deg,
            status = EXCLUDED.status,
            dispatch_phase = EXCLUDED.dispatch_phase,
            progress_km = EXCLUDED.progress_km,
            total_distance_km = EXCLUDED.total_distance_km,
            remaining_dwell_sec = EXCLUDED.remaining_dwell_sec,
            updated_at = EXCLUDED.updated_at
        """, nativeQuery = true)
    void upsertTelemetry(
            @Param("tripId") UUID tripId,
            @Param("vehicleCode") String vehicleCode,
            @Param("lat") double lat,
            @Param("lng") double lng,
            @Param("speedKmh") Double speedKmh,
            @Param("fuelLevelPct") Double fuelLevelPct,
            @Param("currentStopOrder") Integer currentStopOrder,
            @Param("headingDeg") Double headingDeg,
            @Param("status") String status,
            @Param("dispatchPhase") String dispatchPhase,
            @Param("progressKm") Double progressKm,
            @Param("totalDistanceKm") Double totalDistanceKm,
            @Param("remainingDwellSec") Double remainingDwellSec,
            @Param("updatedAt") Instant updatedAt
    );
}
