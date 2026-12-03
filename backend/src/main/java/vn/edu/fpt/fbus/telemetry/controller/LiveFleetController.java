package vn.edu.fpt.fbus.telemetry.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.telemetry.dto.LiveFleetTripItem;
import vn.edu.fpt.fbus.telemetry.service.TelemetryService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/trips")
public class LiveFleetController {

    private final TelemetryService telemetryService;

    public LiveFleetController(TelemetryService telemetryService) {
        this.telemetryService = telemetryService;
    }

    @GetMapping("/live")
    public Map<String, Object> liveFleet() {
        return Map.of(
                "trips", telemetryService.getLiveFleet(),
                "vehicles", telemetryService.getActiveVehicles()
        );
    }
}
