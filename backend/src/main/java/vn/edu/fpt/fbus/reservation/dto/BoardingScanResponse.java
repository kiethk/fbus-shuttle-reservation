package vn.edu.fpt.fbus.reservation.dto;

import java.util.UUID;

public record BoardingScanResponse(
        UUID reservationId,
        String action,
        String ticketCode,
        String studentId,
        String fullName,
        String status,
        Integer walletBalance,
        Integer amountDue
) {
    public BoardingScanResponse(
            UUID reservationId,
            String action,
            String ticketCode,
            String studentId,
            String fullName,
            String status) {
        this(reservationId, action, ticketCode, studentId, fullName, status, null, null);
    }
}
