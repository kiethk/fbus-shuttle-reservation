package vn.edu.fpt.fbus.trip.controller;

import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.trip.dto.CancelTripRequest;
import vn.edu.fpt.fbus.trip.dto.CreateTripRequest;
import vn.edu.fpt.fbus.trip.dto.TripListItem;
import vn.edu.fpt.fbus.trip.dto.TripResponse;
import vn.edu.fpt.fbus.trip.dto.UpdateTripRequest;
import vn.edu.fpt.fbus.trip.service.TripService;
import vn.edu.fpt.fbus.user.entity.User;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/trips")
public class TripController {

    private final TripService tripService;

    public TripController(TripService tripService) {
        this.tripService = tripService;
    }

    @GetMapping
    public Map<String, List<TripListItem>> list(
            @AuthenticationPrincipal User user,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(name = "origin_id", required = false) UUID originId) {
        return Map.of("trips", tripService.listTrips(user, date, originId));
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
}
