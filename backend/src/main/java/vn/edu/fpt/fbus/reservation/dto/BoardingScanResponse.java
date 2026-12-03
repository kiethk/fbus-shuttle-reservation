package vn.edu.fpt.fbus.reservation.dto;

import java.util.UUID;

public record BoardingScanResponse(
        UUID reservationId,
        String action,
        String ticketCode,
        String studentId,
        String fullName,
        String status,
        String paymentMode,
        int amountDue,
        String paymentMessage
) {
    public BoardingScanResponse(
            UUID reservationId,
            String action,
            String ticketCode,
            String studentId,
            String fullName,
            String status) {
        this(reservationId, action, ticketCode, studentId, fullName, status, null, 0, null);
    }
}
