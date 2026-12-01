package vn.edu.fpt.fbus.trip.dto;

import java.util.UUID;

public record LocationSummary(
        UUID id,
        String name,
        String kind,
        String addressNote,
        String mapsUrl
) {}
