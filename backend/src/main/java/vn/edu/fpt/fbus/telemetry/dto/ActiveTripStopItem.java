package vn.edu.fpt.fbus.telemetry.dto;

import java.util.UUID;

public record ActiveTripStopItem(
        int stopOrder,
        UUID locationId,
        String name,
        String kind,
        Double lat,
        Double lng,
        double distanceFromStartKm
) {}
