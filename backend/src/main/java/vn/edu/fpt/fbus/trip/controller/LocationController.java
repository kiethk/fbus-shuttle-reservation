package vn.edu.fpt.fbus.trip.controller;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.trip.dto.PublicLocationResponse;
import vn.edu.fpt.fbus.trip.enums.LocationKind;
import vn.edu.fpt.fbus.trip.repository.LocationRepository;

import java.util.List;

@RestController
@RequestMapping("/api/locations")
public class LocationController {

    private final LocationRepository locationRepository;

    public LocationController(LocationRepository locationRepository) {
        this.locationRepository = locationRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<PublicLocationResponse> listActiveLocations() {
        return locationRepository.findAllByActiveTrueAndKindOrderByNameAsc(LocationKind.PICKUP_POINT).stream()
                .map(location -> new PublicLocationResponse(
                        location.getId(),
                        location.getName(),
                        location.getKind(),
                        location.getAddressNote(),
                        location.getMapsUrl()))
                .toList();
    }
}
