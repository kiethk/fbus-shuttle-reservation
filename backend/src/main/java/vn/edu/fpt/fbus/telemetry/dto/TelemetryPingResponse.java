package vn.edu.fpt.fbus.telemetry.dto;

import java.time.Instant;
import java.util.UUID;

public record TelemetryPingResponse(
        boolean received,
        UUID tripId,
        Instant updatedAt
) {}
