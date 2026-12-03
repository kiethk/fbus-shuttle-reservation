package vn.edu.fpt.fbus.trip.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public record UpdateTripRequest(
        UUID originId,
        UUID destinationId,
        Instant departureTime,
        @Min(value = 1, message = "Sức chứa phải từ 1 đến 100")
        @Max(value = 100, message = "Sức chứa phải từ 1 đến 100")
        Integer capacity,
        @NotBlank(message = "Vui lòng nhập lý do chỉnh sửa")
        @Size(min = 5, max = 500, message = "Lý do chỉnh sửa phải từ 5 đến 500 ký tự")
        String reason,
        UUID vehicleId
) {
    public UpdateTripRequest(
            UUID originId,
            UUID destinationId,
            Instant departureTime,
            Integer capacity,
            String reason) {
        this(originId, destinationId, departureTime, capacity, reason, null);
    }
}
