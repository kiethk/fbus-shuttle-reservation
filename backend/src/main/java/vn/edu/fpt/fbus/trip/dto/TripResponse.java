package vn.edu.fpt.fbus.trip.dto;

import java.time.Instant;
import java.util.UUID;

public record TripResponse(
        UUID id,
        LocationSummary origin,
        LocationSummary destination,
        Instant departureTime,
        int capacity,
        long confirmedCount,
        long availableSeats,
        long waitlistCount,
        String status,
        Instant boardingOpenedAt,
        boolean backup,
        UUID parentTripId
) {}
