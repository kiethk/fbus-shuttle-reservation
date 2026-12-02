package vn.edu.fpt.fbus.telemetry.dto;

import java.util.List;

public record ActiveTripsResponse(
        List<ActiveTripTelemetryItem> trips
) {}
