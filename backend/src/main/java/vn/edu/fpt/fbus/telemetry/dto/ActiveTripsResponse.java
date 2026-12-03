package vn.edu.fpt.fbus.telemetry.dto;

import java.util.List;

public record ActiveTripsResponse(
        List<ActiveTripTelemetryItem> trips,
        List<ActiveVehicleItem> vehicles
) {
    public ActiveTripsResponse(List<ActiveTripTelemetryItem> trips) {
        this(trips, List.of());
    }
}
