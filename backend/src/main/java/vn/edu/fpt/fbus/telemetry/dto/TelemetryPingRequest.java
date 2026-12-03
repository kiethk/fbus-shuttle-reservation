package vn.edu.fpt.fbus.telemetry.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record TelemetryPingRequest(
        @NotNull(message = "Thiếu tripId") UUID tripId,
        @NotBlank(message = "Thiếu vehicleCode") String vehicleCode,
        @NotNull(message = "Thiếu lat") Double lat,
        @NotNull(message = "Thiếu lng") Double lng,
        Double speedKmh,
        Double fuelLevelPct,
        Integer currentStopOrder,
        Double headingDeg,
        String status,
        String dispatchPhase,
        Double progressKm,
        Double totalDistanceKm,
        Double remainingDwellSec
) {
    public TelemetryPingRequest(
            UUID tripId,
            String vehicleCode,
            Double lat,
            Double lng,
            Double speedKmh,
            Double fuelLevelPct,
            Integer currentStopOrder,
            Double headingDeg
    ) {
        this(tripId, vehicleCode, lat, lng, speedKmh, fuelLevelPct, currentStopOrder, headingDeg,
                null, null, null, null, null);
    }
}
