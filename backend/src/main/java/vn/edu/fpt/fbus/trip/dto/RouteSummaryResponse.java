package vn.edu.fpt.fbus.trip.dto;

import java.util.List;
import java.util.UUID;

public record RouteSummaryResponse(
        UUID id,
        String code,
        String name,
        String mode,
        String serviceType,
        double totalDistanceKm,
        int baseFareVnd,
        int headwayMins,
        List<String> stopNames
) {}
