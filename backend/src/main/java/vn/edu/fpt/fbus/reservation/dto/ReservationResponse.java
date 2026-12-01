package vn.edu.fpt.fbus.reservation.dto;

public record ReservationResponse(
        java.util.UUID id,
        String ticketCode,
        String status,
        Integer waitlistPosition,
        TripBrief tripInfo,
        String qrData
) {}
