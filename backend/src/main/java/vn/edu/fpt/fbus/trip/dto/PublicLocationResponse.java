package vn.edu.fpt.fbus.trip.dto;

import vn.edu.fpt.fbus.trip.enums.LocationKind;

import java.util.UUID;

public record PublicLocationResponse(
        UUID id,
        String name,
        LocationKind kind,
        String addressNote,
        String mapsUrl,
        Double lat,
        Double lng
) {}
