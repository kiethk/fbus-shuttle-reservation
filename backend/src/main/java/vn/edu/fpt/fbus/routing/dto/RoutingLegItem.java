package vn.edu.fpt.fbus.routing.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record RoutingLegItem(
        String mode,
        String serviceType,
        String routeCode,
        String routeName,
        UUID tripId,
        String vehicleCode,
        Integer vehicleCapacity,
        UUID fromLocationId,
        String fromName,
        UUID toLocationId,
        String toName,
        Integer boardingStopOrder,
        Integer alightingStopOrder,
        int stopCount,
        double distanceKm,
        int durationMins,
        int fuelCostVnd,
        int ticketCostVnd,
        boolean bookableInApp,
        Instant departureTime,
        List<RouteCoordinate> path,
        List<RouteCoordinate> fullRoutePath,
        List<RouteStopPoint> fullRouteStops
) {}
