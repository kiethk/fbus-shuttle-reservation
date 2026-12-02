package vn.edu.fpt.fbus.trip.dto;

import java.util.UUID;

public record VehicleSummaryResponse(
        UUID id,
        String vehicleCode,
        String licensePlate,
        int capacity,
        double avgSpeedKmh,
        int fuelCostPerKm,
        double fuelLevelPct
) {}
