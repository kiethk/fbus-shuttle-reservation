package vn.edu.fpt.fbus.telemetry;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.telemetry.controller.TelemetryController;
import vn.edu.fpt.fbus.telemetry.dto.ActiveTripsResponse;
import vn.edu.fpt.fbus.telemetry.dto.LiveFleetTripItem;
import vn.edu.fpt.fbus.telemetry.dto.TelemetryPingRequest;
import vn.edu.fpt.fbus.telemetry.dto.TelemetryPingResponse;
import vn.edu.fpt.fbus.telemetry.repository.TripTelemetryRepository;
import vn.edu.fpt.fbus.telemetry.service.TelemetryService;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class TelemetryControllerTest {

    private static final String DEV_KEY = "fbus-telemetry-dev-key";

    @Autowired private TelemetryController telemetryController;
    @Autowired private TelemetryService telemetryService;
    @Autowired private TripTelemetryRepository telemetryRepo;

    private UUID pingedTripId;

    @AfterEach
    void cleanup() {
        if (pingedTripId != null) {
            telemetryRepo.deleteById(pingedTripId);
        }
    }

    @Test
    void rejectsMissingOrWrongTelemetryKeyWith401() {
        ApiException ex1 = assertThrows(ApiException.class, () -> telemetryController.activeTrips(null));
        assertEquals(HttpStatus.UNAUTHORIZED, ex1.getStatus());

        ApiException ex2 = assertThrows(ApiException.class, () -> telemetryController.activeTrips("wrong-key"));
        assertEquals(HttpStatus.UNAUTHORIZED, ex2.getStatus());
    }

    @Test
    void pingUnknownTripReturns404() {
        TelemetryPingRequest req = new TelemetryPingRequest(
                UUID.randomUUID(), "01", 10.8411, 106.8099, 30.0, 80.0, 1, 90.0
        );
        ApiException ex = assertThrows(ApiException.class, () -> telemetryController.ping(DEV_KEY, req));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
    }

    @Test
    void activeTripsAndPingFlowSurfacesLiveFleetAlerts() {
        ActiveTripsResponse active = telemetryController.activeTrips(DEV_KEY);
        assertFalse(active.trips().isEmpty(), "Seeded active trips within 48h window should not be empty");

        var firstTrip = active.trips().getFirst();
        assertFalse(firstTrip.stops().isEmpty());
        pingedTripId = firstTrip.tripId();

        TelemetryPingRequest ping = new TelemetryPingRequest(
                pingedTripId, firstTrip.vehicleCode(), 10.8501, 106.7902, 8.5, 11.0, 2, 180.0
        );
        TelemetryPingResponse res = telemetryController.ping(DEV_KEY, ping);
        assertTrue(res.received());
        assertEquals(pingedTripId, res.tripId());

        List<LiveFleetTripItem> live = telemetryService.getLiveFleet();
        LiveFleetTripItem matched = live.stream()
                .filter(item -> item.tripId().equals(pingedTripId))
                .findFirst()
                .orElseThrow();
        assertTrue(matched.hasLiveTelemetry());
        assertTrue(matched.trafficJam(), "speed 8.5 km/h should trigger trafficJam");
        assertTrue(matched.lowFuel(), "fuel 11% should trigger lowFuel");
        assertEquals(10.8501, matched.lat(), 0.0001);
        assertEquals(2, matched.currentStopOrder());
    }

    @Test
    void extendedPingPersistsStatusPhaseProgressAndStaleThresholdClearsRunning() {
        ActiveTripsResponse active = telemetryController.activeTrips(DEV_KEY);
        assertFalse(active.trips().isEmpty());

        var firstTrip = active.trips().getFirst();
        pingedTripId = firstTrip.tripId();

        TelemetryPingRequest completedPing = new TelemetryPingRequest(
                pingedTripId, firstTrip.vehicleCode(), 10.841021, 106.80982, 0.0, 88.0,
                firstTrip.stops().size(), 122.0, "COMPLETED", "DEPOT_IDLE", 4.0875, 4.0875, 0.0
        );
        telemetryController.ping(DEV_KEY, completedPing);

        LiveFleetTripItem completed = telemetryService.getLiveFleet().stream()
                .filter(item -> item.tripId().equals(pingedTripId))
                .findFirst()
                .orElseThrow();
        assertTrue(completed.hasLiveTelemetry());
        assertEquals("COMPLETED", completed.status());
        assertEquals("DEPOT_IDLE", completed.dispatchPhase());
        assertEquals(4.0875, completed.progressKm(), 0.0001);
        assertEquals(4.0875, completed.totalDistanceKm(), 0.0001);
        assertFalse(completed.trafficJam(), "COMPLETED trip with 0 km/h must not trigger trafficJam");

        // Verify stale non-COMPLETED telemetry (> 90s old) downgrades to IDLE & not live
        var entity = telemetryRepo.findById(pingedTripId).orElseThrow();
        entity.setStatus("RUNNING");
        entity.setDispatchPhase("IN_SERVICE");
        entity.setSpeedKmh(0.0);
        entity.setUpdatedAt(java.time.Instant.now().minusSeconds(120));
        telemetryRepo.saveAndFlush(entity);

        LiveFleetTripItem stale = telemetryService.getLiveFleet().stream()
                .filter(item -> item.tripId().equals(pingedTripId))
                .findFirst()
                .orElseThrow();
        assertFalse(stale.hasLiveTelemetry(), "Stale >90s RUNNING telemetry must not be live");
        assertEquals("IDLE", stale.status());
        assertFalse(stale.trafficJam());
    }
}
