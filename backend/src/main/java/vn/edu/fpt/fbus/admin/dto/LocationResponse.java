package vn.edu.fpt.fbus.admin.dto;

import vn.edu.fpt.fbus.trip.enums.LocationKind;

import java.time.Instant;
import java.util.UUID;

public record LocationResponse(
        UUID id,
        String name,
        LocationKind kind,
        String addressNote,
        String mapsUrl,
        boolean active,
        Instant createdAt
) {
}
