package vn.edu.fpt.fbus.reservation.dto;

import java.time.Instant;
import java.util.UUID;

public record TripBrief(
        UUID id,
        Instant departureTime,
        String origin,
        String destination,
        String vehicleCode,
        String licensePlate,
        String tripPhase,
        Integer currentBoardingStopOrder,
        Instant routeDepartureTime
) {
    public TripBrief(
            UUID id,
            Instant departureTime,
            String origin,
            String destination,
            String vehicleCode,
            String licensePlate
    ) {
        this(id, departureTime, origin, destination, vehicleCode, licensePlate, null, null, null);
    }
}
