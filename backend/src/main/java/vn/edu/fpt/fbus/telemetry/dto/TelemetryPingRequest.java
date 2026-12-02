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
        Double headingDeg
) {}
