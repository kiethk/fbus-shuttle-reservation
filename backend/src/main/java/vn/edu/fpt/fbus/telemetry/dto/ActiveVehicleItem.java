package vn.edu.fpt.fbus.telemetry.dto;

import java.util.UUID;

public record ActiveVehicleItem(
        UUID id,
        String vehicleCode,
        String licensePlate,
        int capacity,
        double avgSpeedKmh,
        int fuelCostPerKm,
        double fuelLevelPct
) {}
