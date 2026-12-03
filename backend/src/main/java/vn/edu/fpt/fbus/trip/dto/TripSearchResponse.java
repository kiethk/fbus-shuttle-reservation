package vn.edu.fpt.fbus.trip.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record TripSearchResponse(List<TripSearchItem> trips) {

    public record TripSearchItem(
            UUID id,
            OriginLocation origin,
            DestinationLocation destination,
            OffsetDateTime departureTime,
            int capacity,
            long confirmedCount,
            int availableSeats,
            long waitlistCount,
            String status,
            MyReservation myReservation,
            String tripPhase,
            int currentBoardingStopOrder,
            List<StopSchedule> stops
    ) {
        public TripSearchItem(
                UUID id,
                OriginLocation origin,
                DestinationLocation destination,
                OffsetDateTime departureTime,
                int capacity,
                long confirmedCount,
                int availableSeats,
                long waitlistCount,
                String status,
                MyReservation myReservation) {
            this(id, origin, destination, departureTime, capacity, confirmedCount, availableSeats, waitlistCount,
                    status, myReservation, "OPEN", 1, List.of());
        }
    }

    public record StopSchedule(
            int stopOrder,
            UUID locationId,
            String name,
            int estimatedOffsetMins,
            OffsetDateTime departureTime
    ) {
    }

    public record OriginLocation(UUID id, String name, String addressNote, String mapsUrl) {
    }

    public record DestinationLocation(UUID id, String name) {
    }

    public record MyReservation(UUID id, String status, String ticketCode, Integer waitlistPosition) {
    }
}
