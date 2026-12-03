package vn.edu.fpt.fbus.reservation.dto;

import java.time.Instant;
import java.util.UUID;

public record TripBrief(
        UUID id,
        Instant departureTime,
        String origin,
        String destination,
        String vehicleCode,
        String licensePlate
) {}
