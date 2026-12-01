package vn.edu.fpt.fbus.reservation.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record NoShowRequest(
        @NotNull(message = "Vui lòng chọn vé")
        UUID reservationId
) {}
