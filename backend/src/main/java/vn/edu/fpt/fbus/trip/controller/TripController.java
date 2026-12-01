package vn.edu.fpt.fbus.trip.controller;

import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.trip.dto.CancelTripRequest;
import vn.edu.fpt.fbus.trip.dto.CreateTripRequest;
import vn.edu.fpt.fbus.trip.dto.TripResponse;
import vn.edu.fpt.fbus.trip.dto.TripSearchResponse;
import vn.edu.fpt.fbus.trip.dto.UpdateTripRequest;
import vn.edu.fpt.fbus.trip.service.TripSearchService;
import vn.edu.fpt.fbus.trip.service.TripService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/trips")
public class TripController {

    private final TripSearchService tripSearchService;
    private final TripService tripService;

    public TripController(TripSearchService tripSearchService) {
        this(tripSearchService, null);
    }

    @Autowired
    public TripController(TripSearchService tripSearchService, TripService tripService) {
        this.tripSearchService = tripSearchService;
        this.tripService = tripService;
    }

    @GetMapping
    public TripSearchResponse search(
            @AuthenticationPrincipal User user,
            @RequestParam(name = "date") String date,
            @RequestParam(name = "origin_id", required = false) String originId) {
        return tripSearchService.search(date, parseOriginId(originId), user);
    }

    @PostMapping
    public ResponseEntity<Map<String, TripResponse>> create(
            @AuthenticationPrincipal User coordinator,
            @Valid @RequestBody CreateTripRequest req) {
        TripResponse trip = tripService.createTrip(coordinator, req);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("trip", trip));
    }

    @PatchMapping("/{id}")
    public Map<String, TripResponse> update(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateTripRequest req) {
        return Map.of("trip", tripService.updateTrip(coordinator, id, req));
    }

    @PostMapping("/{id}/cancel")
    public Map<String, TripResponse> cancel(
            @AuthenticationPrincipal User coordinator,
            @PathVariable UUID id,
            @Valid @RequestBody CancelTripRequest req) {
        return Map.of("trip", tripService.cancelTrip(coordinator, id, req));
    }

    private UUID parseOriginId(String originId) {
        if (originId == null || originId.isBlank()) {
            return null;
        }
        try {
            return UUID.fromString(originId.trim());
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
