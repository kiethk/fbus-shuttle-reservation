package vn.edu.fpt.fbus.trip.controller;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.trip.dto.TripListItem;
import vn.edu.fpt.fbus.trip.service.TripService;
import vn.edu.fpt.fbus.user.entity.User;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/coordinator/trips")
public class CoordinatorTripController {

    private final TripService tripService;

    public CoordinatorTripController(TripService tripService) {
        this.tripService = tripService;
    }

    @GetMapping
    public Map<String, List<TripListItem>> listAllForCoordinator(
            @AuthenticationPrincipal User user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(name = "origin_id", required = false) UUID originId) {
        return Map.of("trips", tripService.listTrips(user, date, originId));
    }
}
