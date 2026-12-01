package vn.edu.fpt.fbus.reservation.dto;

import java.util.UUID;

public record BoardingScanResponse(
        UUID reservationId,
        String action,
        String ticketCode,
        String studentId,
        String fullName,
        String status
) {}
