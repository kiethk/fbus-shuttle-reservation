package vn.edu.fpt.fbus.telemetry.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record LiveFleetTripItem(
        UUID tripId,
        String routeCode,
        String routeName,
        String serviceType,
        String vehicleCode,
        int capacity,
        double avgSpeedKmh,
        int fuelCostPerKm,
        Double lat,
        Double lng,
        Double speedKmh,
        Double fuelLevelPct,
        Integer currentStopOrder,
        Double headingDeg,
        boolean hasLiveTelemetry,
        boolean trafficJam,
        boolean lowFuel,
        Instant departureTime,
        Instant telemetryUpdatedAt,
        List<ActiveTripStopItem> stops,
        String status,
        String dispatchPhase,
        Double progressKm,
        Double totalDistanceKm,
        Double remainingDwellSec
) {}
