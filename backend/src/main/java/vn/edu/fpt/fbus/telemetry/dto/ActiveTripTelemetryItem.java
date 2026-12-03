package vn.edu.fpt.fbus.telemetry.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ActiveTripTelemetryItem(
        UUID tripId,
        String routeCode,
        String routeName,
        String vehicleCode,
        double avgSpeedKmh,
        int fuelCostPerKm,
        double fuelLevelPct,
        Instant departureTime,
        List<ActiveTripStopItem> stops
) {}
