package vn.edu.fpt.fbus.trip.dto;

import java.util.UUID;

public record TripMyReservationSummary(
        UUID id,
        String status,
        String ticketCode,
        Integer waitlistPosition
) {}
