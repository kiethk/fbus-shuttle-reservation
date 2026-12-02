package vn.edu.fpt.fbus.routing.dto;

import java.util.UUID;

public record RouteStopPoint(
        UUID locationId,
        String name,
        int stopOrder,
        double lat,
        double lng
) {}
