package vn.edu.fpt.fbus.reservation.dto;

import java.time.Instant;
import java.util.UUID;

public record RosterTripSummary(
        UUID id,
        Instant departureTime,
        String origin,
        String destination,
        int capacity,
        String status,
        Instant boardingOpenedAt,
        boolean backup
) {}
