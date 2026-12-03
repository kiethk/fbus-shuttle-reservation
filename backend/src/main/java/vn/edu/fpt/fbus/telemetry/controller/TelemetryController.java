package vn.edu.fpt.fbus.telemetry.controller;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.telemetry.dto.ActiveTripsResponse;
import vn.edu.fpt.fbus.telemetry.dto.LiveFleetTripItem;
import vn.edu.fpt.fbus.telemetry.dto.TelemetryPingRequest;
import vn.edu.fpt.fbus.telemetry.dto.TelemetryPingResponse;
import vn.edu.fpt.fbus.telemetry.service.TelemetryService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/telemetry")
public class TelemetryController {

    private final TelemetryService telemetryService;

    public TelemetryController(TelemetryService telemetryService) {
        this.telemetryService = telemetryService;
    }

    @GetMapping("/active-trips")
    public ActiveTripsResponse activeTrips(
            @RequestHeader(value = "X-Telemetry-Key", required = false) String telemetryKey) {
        telemetryService.validateKey(telemetryKey);
        return telemetryService.getActiveTrips();
    }

    @GetMapping("/live-fleet")
    public Map<String, Object> liveFleet(
            @RequestHeader(value = "X-Telemetry-Key", required = false) String telemetryKey) {
        telemetryService.validateKey(telemetryKey);
        return Map.of(
                "trips", telemetryService.getLiveFleet(),
                "vehicles", telemetryService.getActiveVehicles()
        );
    }

    @PostMapping("/ping")
    public TelemetryPingResponse ping(
            @RequestHeader(value = "X-Telemetry-Key", required = false) String telemetryKey,
            @Valid @RequestBody TelemetryPingRequest req) {
        telemetryService.validateKey(telemetryKey);
        return telemetryService.recordPing(req);
    }
}
