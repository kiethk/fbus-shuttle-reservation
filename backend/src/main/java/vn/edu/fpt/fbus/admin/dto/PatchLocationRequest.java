package vn.edu.fpt.fbus.admin.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.Size;
import vn.edu.fpt.fbus.trip.enums.LocationKind;

public record PatchLocationRequest(
        @Size(min = 2, max = 100) String name,
        LocationKind kind,
        @Size(max = 500) @JsonAlias("address_note") String addressNote,
        @Size(max = 2000) @JsonAlias("maps_url") String mapsUrl,
        @JsonAlias("is_active") Boolean active
) {
}
