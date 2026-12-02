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
            current_stop_order, heading_deg, updated_at
        ) VALUES (
            :tripId, :vehicleCode, :lat, :lng, :speedKmh, :fuelLevelPct,
            :currentStopOrder, :headingDeg, :updatedAt
        )
        ON CONFLICT (trip_id) DO UPDATE SET
            vehicle_code = EXCLUDED.vehicle_code,
            lat = EXCLUDED.lat,
            lng = EXCLUDED.lng,
            speed_kmh = EXCLUDED.speed_kmh,
            fuel_level_pct = EXCLUDED.fuel_level_pct,
            current_stop_order = EXCLUDED.current_stop_order,
            heading_deg = EXCLUDED.heading_deg,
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
            @Param("updatedAt") Instant updatedAt
    );
}
