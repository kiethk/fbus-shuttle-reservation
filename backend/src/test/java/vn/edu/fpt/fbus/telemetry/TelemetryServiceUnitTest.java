package vn.edu.fpt.fbus.telemetry;

import org.junit.jupiter.api.Test;
import vn.edu.fpt.fbus.reservation.service.BoardingService;
import vn.edu.fpt.fbus.telemetry.dto.LiveFleetTripItem;
import vn.edu.fpt.fbus.telemetry.dto.TelemetryPingRequest;
import vn.edu.fpt.fbus.telemetry.entity.TripTelemetry;
import vn.edu.fpt.fbus.telemetry.repository.TripTelemetryRepository;
import vn.edu.fpt.fbus.telemetry.service.TelemetryService;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.entity.Vehicle;
import vn.edu.fpt.fbus.trip.enums.LocationKind;
import vn.edu.fpt.fbus.trip.enums.RouteServiceType;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.trip.repository.VehicleRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class TelemetryServiceUnitTest {

    private Trip buildSampleTrip(UUID tripId, String vehicleCode) {
        Location orig = new Location();
        orig.setName("Ga Metro Khu CNC");
        orig.setKind(LocationKind.METRO_STATION);
        orig.setLat(10.855);
        orig.setLng(106.7897);

        Location dest = new Location();
        dest.setName("FPTU Campus");
        dest.setKind(LocationKind.CAMPUS);
        dest.setLat(10.8411);
        dest.setLng(106.8099);

        Route route = new Route();
        route.setCode("FB-04-IN");
        route.setName("Feeder Ga Metro Khu CNC -> FPTU Campus");
        route.setServiceType(RouteServiceType.FEEDER);

        Vehicle vehicle = new Vehicle();
        vehicle.setVehicleCode(vehicleCode);
        vehicle.setAvgSpeedKmh(44.6);
        vehicle.setFuelCostPerKm(2800);
        vehicle.setFuelLevelPct(90.0);

        Trip trip = mock(Trip.class);
        when(trip.getId()).thenReturn(tripId);
        when(trip.getRoute()).thenReturn(route);
        when(trip.getVehicle()).thenReturn(vehicle);
        when(trip.getVehicleCode()).thenReturn(vehicleCode);
        when(trip.getOrigin()).thenReturn(orig);
        when(trip.getDestination()).thenReturn(dest);
        when(trip.getCapacity()).thenReturn(16);
        when(trip.getCurrentBoardingStopOrder()).thenReturn(1);
        when(trip.getDepartureTime()).thenReturn(Instant.now().minusSeconds(120));
        return trip;
    }

    @Test
    void recordPingForwardsExtendedStatusPhaseAndProgress() {
        TripRepository tripRepo = mock(TripRepository.class);
        RouteStopRepository routeStopRepo = mock(RouteStopRepository.class);
        VehicleRepository vehicleRepo = mock(VehicleRepository.class);
        TripTelemetryRepository telemetryRepo = mock(TripTelemetryRepository.class);

        UUID tripId = UUID.randomUUID();
        Trip trip = buildSampleTrip(tripId, "17");
        when(tripRepo.findById(tripId)).thenReturn(Optional.of(trip));

        TelemetryService service = new TelemetryService(
                tripRepo, routeStopRepo, vehicleRepo, telemetryRepo, "dev-key"
        );

        TelemetryPingRequest req = new TelemetryPingRequest(
                tripId, "17", 10.841021, 106.80982, 0.0, 84.0, 2, 122.0,
                "completed", "depot_idle", 4.0875, 4.0875, 0.0
        );

        var res = service.recordPing(req);
        assertTrue(res.received());
        verify(telemetryRepo).upsertTelemetry(
                eq(tripId), eq("17"), eq(10.841021), eq(106.80982),
                eq(0.0), eq(84.0), eq(2), eq(122.0),
                eq("COMPLETED"), eq("DEPOT_IDLE"), eq(4.0875), eq(4.0875), eq(0.0),
                any(Instant.class)
        );
    }

    @Test
    void getLiveFleetDowngradesStaleRunningTelemetryAndPreservesCompleted() {
        TripRepository tripRepo = mock(TripRepository.class);
        RouteStopRepository routeStopRepo = mock(RouteStopRepository.class);
        VehicleRepository vehicleRepo = mock(VehicleRepository.class);
        TripTelemetryRepository telemetryRepo = mock(TripTelemetryRepository.class);

        UUID staleTripId = UUID.randomUUID();
        UUID completedTripId = UUID.randomUUID();
        Trip staleTrip = buildSampleTrip(staleTripId, "02");
        Trip completedTrip = buildSampleTrip(completedTripId, "17");

        when(tripRepo.findTripsInWindowByStatuses(anyList(), any(), any()))
                .thenReturn(List.of(staleTrip, completedTrip));
        when(routeStopRepo.findByRouteIdInOrderByStopOrderAsc(anyList())).thenReturn(List.of());

        TripTelemetry staleTt = new TripTelemetry();
        staleTt.setTripId(staleTripId);
        staleTt.setVehicleCode("02");
        staleTt.setLat(10.85);
        staleTt.setLng(106.80);
        staleTt.setSpeedKmh(0.0);
        staleTt.setStatus("RUNNING");
        staleTt.setDispatchPhase("IN_SERVICE");
        staleTt.setUpdatedAt(Instant.now().minusSeconds(120));

        TripTelemetry completedTt = new TripTelemetry();
        completedTt.setTripId(completedTripId);
        completedTt.setVehicleCode("17");
        completedTt.setLat(10.841021);
        completedTt.setLng(106.80982);
        completedTt.setSpeedKmh(0.0);
        completedTt.setCurrentStopOrder(2);
        completedTt.setStatus("COMPLETED");
        completedTt.setDispatchPhase("DEPOT_IDLE");
        completedTt.setProgressKm(4.0875);
        completedTt.setTotalDistanceKm(4.0875);
        completedTt.setUpdatedAt(Instant.now().minusSeconds(300));

        when(telemetryRepo.findAllByTripIdIn(anyList())).thenReturn(List.of(staleTt, completedTt));

        TelemetryService service = new TelemetryService(
                tripRepo, routeStopRepo, vehicleRepo, telemetryRepo, "dev-key"
        );

        List<LiveFleetTripItem> live = service.getLiveFleet();
        assertEquals(2, live.size());

        LiveFleetTripItem xe02 = live.stream().filter(i -> i.tripId().equals(staleTripId)).findFirst().orElseThrow();
        assertFalse(xe02.hasLiveTelemetry(), "Stale >90s RUNNING row must downgrade to not-live");
        assertEquals("IDLE", xe02.status());
        assertEquals("DEPOT_IDLE", xe02.dispatchPhase());
        assertEquals(10.8411, xe02.lat(), 0.0001, "DEPOT_IDLE must park at FPTU Campus rather than outer origin");
        assertEquals(106.8099, xe02.lng(), 0.0001);
        assertFalse(xe02.trafficJam());

        LiveFleetTripItem xe17 = live.stream().filter(i -> i.tripId().equals(completedTripId)).findFirst().orElseThrow();
        assertTrue(xe17.hasLiveTelemetry(), "COMPLETED row remains authoritative even after 90s");
        assertEquals("COMPLETED", xe17.status());
        assertEquals(0.0, xe17.speedKmh());
        assertEquals(4.0875, xe17.progressKm(), 0.0001);
        assertEquals(4.0875, xe17.totalDistanceKm(), 0.0001);
        assertFalse(xe17.trafficJam());
    }

    @Test
    void getActiveVehiclesIncludesSpareVehicles19And20() {
        TripRepository tripRepo = mock(TripRepository.class);
        RouteStopRepository routeStopRepo = mock(RouteStopRepository.class);
        VehicleRepository vehicleRepo = mock(VehicleRepository.class);
        TripTelemetryRepository telemetryRepo = mock(TripTelemetryRepository.class);

        Vehicle xe19 = new Vehicle();
        xe19.setVehicleCode("19");
        xe19.setLicensePlate("51B-203.19");
        xe19.setCapacity(45);
        xe19.setAvgSpeedKmh(38.0);
        xe19.setFuelCostPerKm(4200);
        xe19.setFuelLevelPct(98.0);

        Vehicle xe20 = new Vehicle();
        xe20.setVehicleCode("20");
        xe20.setLicensePlate("51B-203.20");
        xe20.setCapacity(29);
        xe20.setAvgSpeedKmh(40.0);
        xe20.setFuelCostPerKm(3200);
        xe20.setFuelLevelPct(98.0);

        when(vehicleRepo.findAllByActiveTrueOrderByVehicleCodeAsc()).thenReturn(List.of(xe19, xe20));

        TelemetryService service = new TelemetryService(
                tripRepo, routeStopRepo, vehicleRepo, telemetryRepo, "dev-key"
        );

        var vehicles = service.getActiveVehicles();
        assertEquals(2, vehicles.size());
        assertEquals("19", vehicles.get(0).vehicleCode());
        assertEquals("20", vehicles.get(1).vehicleCode());
    }

    @Test
    void recordPingCompletedAtFinalStopTriggersAutoCompletionOnlyAfterStart() {
        TripRepository tripRepo = mock(TripRepository.class);
        RouteStopRepository routeStopRepo = mock(RouteStopRepository.class);
        VehicleRepository vehicleRepo = mock(VehicleRepository.class);
        TripTelemetryRepository telemetryRepo = mock(TripTelemetryRepository.class);
        BoardingService boardingService = mock(BoardingService.class);

        UUID tripId = UUID.randomUUID();
        Trip startedTrip = buildSampleTrip(tripId, "17");
        when(startedTrip.getStatus()).thenReturn(TripStatus.OPEN);
        when(tripRepo.findById(tripId)).thenReturn(Optional.of(startedTrip));

        RouteStop stop1 = new RouteStop();
        stop1.setStopOrder(1);
        RouteStop stop2 = new RouteStop();
        stop2.setStopOrder(2);
        when(routeStopRepo.findByRouteIdOrderByStopOrderAsc(any())).thenReturn(List.of(stop1, stop2));

        TelemetryService service = new TelemetryService(
                tripRepo, routeStopRepo, vehicleRepo, telemetryRepo, "dev-key", boardingService
        );

        service.recordPing(new TelemetryPingRequest(
                tripId, "17", 10.841021, 106.80982, 0.0, 84.0, 2, 122.0,
                "COMPLETED", "DEPOT_IDLE", 4.0875, 4.0875, 0.0
        ));
        verify(boardingService).completeTripFromTelemetry(eq(tripId), any(Instant.class));

        // Future unstarted trip must NOT auto-complete on stale/demo COMPLETED ping
        UUID futureTripId = UUID.randomUUID();
        Trip futureTrip = buildSampleTrip(futureTripId, "19");
        when(futureTrip.getStatus()).thenReturn(TripStatus.OPEN);
        when(futureTrip.getDepartureTime()).thenReturn(Instant.now().plusSeconds(1800));
        when(futureTrip.getBoardingOpenedAt()).thenReturn(null);
        when(tripRepo.findById(futureTripId)).thenReturn(Optional.of(futureTrip));

        service.recordPing(new TelemetryPingRequest(
                futureTripId, "19", 10.841021, 106.80982, 0.0, 84.0, 2, 122.0,
                "COMPLETED", "DEPOT_IDLE", 4.0, 4.0, 0.0
        ));
        verify(boardingService, never()).completeTripFromTelemetry(eq(futureTripId), any(Instant.class));
    }
}
