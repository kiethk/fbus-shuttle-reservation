package vn.edu.fpt.fbus.trip.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.UUID;

public record CreateTripRequest(
        UUID originId,
        UUID destinationId,
        @NotNull(message = "Vui lòng chọn giờ khởi hành")
        Instant departureTime,
        @Min(value = 1, message = "Sức chứa phải từ 1 đến 100")
        @Max(value = 100, message = "Sức chứa phải từ 1 đến 100")
        Integer capacity,
        UUID routeId,
        UUID vehicleId
) {}
