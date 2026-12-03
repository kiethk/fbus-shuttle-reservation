package vn.edu.fpt.fbus.reservation.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record RosterTripSummary(
        UUID id,
        Instant departureTime,
        String origin,
        String destination,
        int capacity,
        String status,
        Instant boardingOpenedAt,
        boolean backup,
        String vehicleCode,
        String licensePlate,
        int currentBoardingStopOrder,
        List<RosterStopItem> stops
) {}
