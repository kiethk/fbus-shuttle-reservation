package vn.edu.fpt.fbus.trip.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.trip.dto.TripSearchResponse;
import vn.edu.fpt.fbus.trip.service.TripSearchService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.UUID;

@RestController
@RequestMapping("/api/trips")
public class TripController {

    private final TripSearchService tripSearchService;

    public TripController(TripSearchService tripSearchService) {
        this.tripSearchService = tripSearchService;
    }

    @GetMapping
    public TripSearchResponse search(
            @AuthenticationPrincipal User user,
            @RequestParam(name = "date") String date,
            @RequestParam(name = "origin_id", required = false) String originId) {
        return tripSearchService.search(date, parseOriginId(originId), user);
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
