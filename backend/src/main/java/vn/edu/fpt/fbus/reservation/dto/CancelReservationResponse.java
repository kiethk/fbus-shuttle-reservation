package vn.edu.fpt.fbus.reservation.dto;

public record CancelReservationResponse(
        String message,
        String status,
        boolean strikeApplied,
        String promotedTicketCode
) {}
