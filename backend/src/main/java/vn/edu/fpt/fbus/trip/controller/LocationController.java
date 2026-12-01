package vn.edu.fpt.fbus.trip.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.trip.dto.LocationSummary;
import vn.edu.fpt.fbus.trip.service.TripService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/locations")
public class LocationController {

    private final TripService tripService;

    public LocationController(TripService tripService) {
        this.tripService = tripService;
    }

    @GetMapping
    public Map<String, List<LocationSummary>> list() {
        return Map.of("locations", tripService.listActiveLocations());
    }
}
