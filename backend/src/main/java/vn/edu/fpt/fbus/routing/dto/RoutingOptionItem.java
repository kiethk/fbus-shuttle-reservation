package vn.edu.fpt.fbus.routing.dto;

import java.util.List;

public record RoutingOptionItem(
        String strategy,
        String label,
        String badge,
        String tradeoffSummary,
        double totalDistanceKm,
        int totalEtaMins,
        int totalStops,
        int totalFuelCostPerPassengerVnd,
        int totalTicketCostVnd,
        boolean includesMetro,
        List<RoutingLegItem> legs
) {}
