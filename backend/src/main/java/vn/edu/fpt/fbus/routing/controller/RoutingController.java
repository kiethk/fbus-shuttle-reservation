package vn.edu.fpt.fbus.routing.controller;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.routing.dto.RoutingSuggestResponse;
import vn.edu.fpt.fbus.routing.service.RoutingService;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.UUID;

@RestController
@RequestMapping("/api/routing")
public class RoutingController {

    private final RoutingService routingService;

    public RoutingController(RoutingService routingService) {
        this.routingService = routingService;
    }

    @GetMapping("/suggest")
    public RoutingSuggestResponse suggest(
            @AuthenticationPrincipal User user,
            @RequestParam(name = "fromLocationId", required = false) UUID fromLocationId,
            @RequestParam(name = "toLocationId", required = false) UUID toLocationId,
            @RequestParam(name = "fromLat", required = false) Double fromLat,
            @RequestParam(name = "fromLng", required = false) Double fromLng,
            @RequestParam(name = "toLat", required = false) Double toLat,
            @RequestParam(name = "toLng", required = false) Double toLng,
            @RequestParam(name = "date", required = false) String date,
            @RequestParam(name = "departureTime", required = false) String departureTime) {
        return routingService.suggest(user, fromLocationId, toLocationId, fromLat, fromLng, toLat, toLng, date, departureTime);
    }
}
