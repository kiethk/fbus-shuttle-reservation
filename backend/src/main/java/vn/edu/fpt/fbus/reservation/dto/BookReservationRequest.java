package vn.edu.fpt.fbus.reservation.dto;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record BookReservationRequest(
        @NotNull(message = "Thiếu tripId") UUID tripId,
        Integer boardingStopOrder,
        Integer alightingStopOrder,
        String paymentMethod
) {}
