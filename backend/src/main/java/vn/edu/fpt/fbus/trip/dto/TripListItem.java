package vn.edu.fpt.fbus.trip.dto;

import java.time.Instant;
import java.util.UUID;

public record TripListItem(
        UUID id,
        LocationSummary origin,
        LocationSummary destination,
        Instant departureTime,
        int capacity,
        long confirmedCount,
        long availableSeats,
        long waitlistCount,
        String status,
        TripMyReservationSummary myReservation,
        boolean backup,
        UUID parentTripId,
        Instant estimatedArrivalTime
) {
    public TripListItem(
            UUID id,
            LocationSummary origin,
            LocationSummary destination,
            Instant departureTime,
            int capacity,
            long confirmedCount,
            long availableSeats,
            long waitlistCount,
            String status,
            TripMyReservationSummary myReservation,
            boolean backup,
            UUID parentTripId) {
        this(id, origin, destination, departureTime, capacity, confirmedCount, availableSeats, waitlistCount, status, myReservation, backup, parentTripId, null);
    }
}
