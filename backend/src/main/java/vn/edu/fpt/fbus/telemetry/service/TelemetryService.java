package vn.edu.fpt.fbus.telemetry.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.reservation.service.BoardingService;
import vn.edu.fpt.fbus.telemetry.dto.ActiveTripStopItem;
import vn.edu.fpt.fbus.telemetry.dto.ActiveTripTelemetryItem;
import vn.edu.fpt.fbus.telemetry.dto.ActiveTripsResponse;
import vn.edu.fpt.fbus.telemetry.dto.ActiveVehicleItem;
import vn.edu.fpt.fbus.telemetry.dto.LiveFleetTripItem;
import vn.edu.fpt.fbus.telemetry.dto.TelemetryPingRequest;
import vn.edu.fpt.fbus.telemetry.dto.TelemetryPingResponse;
import vn.edu.fpt.fbus.telemetry.entity.TripTelemetry;
import vn.edu.fpt.fbus.telemetry.repository.TripTelemetryRepository;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.entity.Vehicle;
import vn.edu.fpt.fbus.trip.enums.LocationKind;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.trip.repository.VehicleRepository;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class TelemetryService {

    private static final double TRAFFIC_JAM_SPEED_KMH = 12.0;
    private static final double LOW_FUEL_PCT = 15.0;
    private static final double DEFAULT_DEPOT_LAT = 10.8411;
    private static final double DEFAULT_DEPOT_LNG = 106.8099;
    public static final long STALE_TELEMETRY_SECONDS = 90L;
    private static final List<TripStatus> TELEMETRY_ACTIVE_STATUSES =
            List.of(TripStatus.OPEN, TripStatus.DEPARTED);

    private final TripRepository tripRepo;
    private final RouteStopRepository routeStopRepo;
    private final VehicleRepository vehicleRepo;
    private final TripTelemetryRepository telemetryRepo;
    private final String expectedTelemetryKey;
    private final BoardingService boardingService;

    public TelemetryService(
            TripRepository tripRepo,
            RouteStopRepository routeStopRepo,
            VehicleRepository vehicleRepo,
            TripTelemetryRepository telemetryRepo,
            String expectedTelemetryKey) {
        this(tripRepo, routeStopRepo, vehicleRepo, telemetryRepo, expectedTelemetryKey, null);
    }

    @Autowired
    public TelemetryService(
            TripRepository tripRepo,
            RouteStopRepository routeStopRepo,
            VehicleRepository vehicleRepo,
            TripTelemetryRepository telemetryRepo,
            @Value("${app.telemetry.key:fbus-telemetry-dev-key}") String expectedTelemetryKey,
            @Lazy BoardingService boardingService) {
        this.tripRepo = tripRepo;
        this.routeStopRepo = routeStopRepo;
        this.vehicleRepo = vehicleRepo;
        this.telemetryRepo = telemetryRepo;
        this.expectedTelemetryKey = expectedTelemetryKey;
        this.boardingService = boardingService;
    }

    public void validateKey(String providedKey) {
        if (providedKey == null || providedKey.isBlank() || expectedTelemetryKey == null || expectedTelemetryKey.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Thiếu hoặc sai X-Telemetry-Key");
        }
        boolean matched = MessageDigest.isEqual(
                providedKey.trim().getBytes(StandardCharsets.UTF_8),
                expectedTelemetryKey.trim().getBytes(StandardCharsets.UTF_8)
        );
        if (!matched) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Thiếu hoặc sai X-Telemetry-Key");
        }
    }

    @Transactional(readOnly = true)
    public ActiveTripsResponse getActiveTrips() {
        Instant now = Instant.now();
        List<Trip> trips = tripRepo.findTripsInWindowByStatuses(
                TELEMETRY_ACTIVE_STATUSES,
                now.minus(Duration.ofHours(2)),
                now.plus(Duration.ofHours(48))
        );
        Map<UUID, List<RouteStop>> stopsByRoute = loadStopsByRoute(trips);

        List<ActiveTripTelemetryItem> items = new ArrayList<>();
        for (Trip trip : trips) {
            Route route = trip.getRoute();
            Vehicle vehicle = trip.getVehicle();
            String routeCode = route != null ? route.getCode() : "LEGACY";
            String routeName = route != null
                    ? route.getName()
                    : trip.getOrigin().getName() + " -> " + trip.getDestination().getName();
            String vehicleCode = resolveVehicleCode(trip, vehicle);
            double avgSpeed = vehicle != null ? vehicle.getAvgSpeedKmh() : 38.0;
            int fuelCostPerKm = vehicle != null ? vehicle.getFuelCostPerKm() : 3500;
            double fuelLevelPct = vehicle != null ? vehicle.getFuelLevelPct() : 95.0;

            List<ActiveTripStopItem> stopItems = toStopItems(trip, stopsByRoute);
            items.add(new ActiveTripTelemetryItem(
                    trip.getId(),
                    routeCode,
                    routeName,
                    vehicleCode,
                    avgSpeed,
                    fuelCostPerKm,
                    fuelLevelPct,
                    trip.getDepartureTime(),
                    stopItems
            ));
        }

        return new ActiveTripsResponse(items, getActiveVehicles());
    }

    @Transactional(readOnly = true)
    public List<ActiveVehicleItem> getActiveVehicles() {
        return vehicleRepo.findAllByActiveTrueOrderByVehicleCodeAsc().stream()
                .map(v -> new ActiveVehicleItem(
                        v.getId(),
                        v.getVehicleCode(),
                        v.getLicensePlate(),
                        v.getCapacity(),
                        v.getAvgSpeedKmh(),
                        v.getFuelCostPerKm(),
                        v.getFuelLevelPct()
                ))
                .toList();
    }

    @Transactional
    public TelemetryPingResponse recordPing(TelemetryPingRequest req) {
        Trip trip = tripRepo.findById(req.tripId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));

        Instant now = Instant.now();
        String normalizedStatus = normalizeUpperToken(req.status(), 24);
        String normalizedPhase = normalizeUpperToken(req.dispatchPhase(), 32);
        Double safeProgressKm = req.progressKm() != null && Double.isFinite(req.progressKm())
                ? Math.max(0.0, req.progressKm()) : null;
        Double safeTotalDistKm = req.totalDistanceKm() != null && Double.isFinite(req.totalDistanceKm())
                ? Math.max(0.0, req.totalDistanceKm()) : null;
        Double safeDwellSec = req.remainingDwellSec() != null && Double.isFinite(req.remainingDwellSec())
                ? Math.max(0.0, req.remainingDwellSec()) : null;

        telemetryRepo.upsertTelemetry(
                trip.getId(),
                req.vehicleCode().trim(),
                req.lat(),
                req.lng(),
                req.speedKmh(),
                req.fuelLevelPct(),
                req.currentStopOrder(),
                req.headingDeg(),
                normalizedStatus,
                normalizedPhase,
                safeProgressKm,
                safeTotalDistKm,
                safeDwellSec,
                now
        );

        // Update vehicle fuel level only when changed by >= 1% to minimize row lock contention
        if (req.fuelLevelPct() != null && trip.getVehicle() != null) {
            Vehicle vehicle = trip.getVehicle();
            if (Math.abs(vehicle.getFuelLevelPct() - req.fuelLevelPct()) >= 1.0) {
                vehicle.setFuelLevelPct(Math.max(0.0, Math.min(100.0, req.fuelLevelPct())));
                vehicleRepo.save(vehicle);
            }
        }

        if ("COMPLETED".equals(normalizedStatus)
                && boardingService != null
                && trip.getStatus() == TripStatus.OPEN) {
            boolean started = trip.getBoardingOpenedAt() != null
                    || (trip.getDepartureTime() != null && !now.isBefore(trip.getDepartureTime()));
            if (started) {
                int lastStopOrder = 2;
                if (trip.getRoute() != null) {
                    List<RouteStop> stops = routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId());
                    if (!stops.isEmpty()) {
                        lastStopOrder = stops.getLast().getStopOrder();
                    }
                }
                if (req.currentStopOrder() == null || req.currentStopOrder() >= lastStopOrder) {
                    boardingService.completeTripFromTelemetry(trip.getId(), now);
                }
            }
        }

        return new TelemetryPingResponse(true, trip.getId(), now);
    }

    @Transactional(readOnly = true)
    public List<LiveFleetTripItem> getLiveFleet() {
        Instant now = Instant.now();
        List<Trip> trips = tripRepo.findTripsInWindowByStatuses(
                TELEMETRY_ACTIVE_STATUSES,
                now.minus(Duration.ofHours(2)),
                now.plus(Duration.ofHours(48))
        );
        if (trips.isEmpty()) {
            return List.of();
        }

        List<UUID> tripIds = trips.stream().map(Trip::getId).toList();
        Map<UUID, TripTelemetry> telemetryMap = new HashMap<>();
        for (TripTelemetry tt : telemetryRepo.findAllByTripIdIn(tripIds)) {
            telemetryMap.put(tt.getTripId(), tt);
        }
        Map<UUID, List<RouteStop>> stopsByRoute = loadStopsByRoute(trips);

        List<LiveFleetTripItem> result = new ArrayList<>();
        for (Trip trip : trips) {
            Route route = trip.getRoute();
            Vehicle vehicle = trip.getVehicle();
            TripTelemetry tt = telemetryMap.get(trip.getId());
            List<ActiveTripStopItem> stops = toStopItems(trip, stopsByRoute);

            String routeCode = route != null ? route.getCode() : "LEGACY";
            String routeName = route != null
                    ? route.getName()
                    : trip.getOrigin().getName() + " -> " + trip.getDestination().getName();
            String serviceType = route != null ? route.getServiceType().name() : "STANDARD";
            String vehicleCode = resolveVehicleCode(trip, vehicle);
            double avgSpeed = vehicle != null ? vehicle.getAvgSpeedKmh() : 38.0;
            int fuelCostPerKm = vehicle != null ? vehicle.getFuelCostPerKm() : 3500;

            String rawStatus = tt != null ? normalizeUpperToken(tt.getStatus(), 24) : null;
            String rawPhase = tt != null ? normalizeUpperToken(tt.getDispatchPhase(), 32) : null;
            boolean isCompleted = "COMPLETED".equals(rawStatus);
            boolean isFresh = tt != null && (
                    isCompleted ||
                    (tt.getUpdatedAt() != null &&
                            Duration.between(tt.getUpdatedAt(), now).getSeconds() <= STALE_TELEMETRY_SECONDS)
            );
            boolean hasLive = isFresh;

            Integer currentStopOrder = isFresh && tt.getCurrentStopOrder() != null
                    ? tt.getCurrentStopOrder()
                    : trip.getCurrentBoardingStopOrder();
            double[] depotCoords = isFresh ? null : resolveDepotCoordinates(trip, stops);
            Double lat = isFresh ? tt.getLat() : depotCoords[0];
            Double lng = isFresh ? tt.getLng() : depotCoords[1];
            Double speedKmh = isFresh ? (isCompleted ? Double.valueOf(0.0) : tt.getSpeedKmh()) : null;
            Double fuelLevelPct = tt != null && tt.getFuelLevelPct() != null
                    ? tt.getFuelLevelPct()
                    : (vehicle != null ? vehicle.getFuelLevelPct() : 95.0);
            Double headingDeg = isFresh && tt.getHeadingDeg() != null ? tt.getHeadingDeg() : 0.0;

            String effectiveStatus = isFresh ? rawStatus : "IDLE";
            String effectivePhase = isFresh ? rawPhase : "DEPOT_IDLE";
            Double progressKm = isFresh ? tt.getProgressKm() : null;
            Double totalDistanceKm = isFresh ? tt.getTotalDistanceKm() : null;
            Double remainingDwellSec = isFresh && "DWELLING".equals(effectiveStatus)
                    ? tt.getRemainingDwellSec()
                    : 0.0;

            boolean isActivelyMovingStatus =
                    effectiveStatus == null || "RUNNING".equals(effectiveStatus);
            boolean trafficJam = hasLive
                    && !isCompleted
                    && isActivelyMovingStatus
                    && !"STAGING_AT_ORIGIN".equals(effectivePhase)
                    && !"DEPOT_IDLE".equals(effectivePhase)
                    && speedKmh != null
                    && speedKmh < TRAFFIC_JAM_SPEED_KMH;
            boolean lowFuel = fuelLevelPct != null && fuelLevelPct <= LOW_FUEL_PCT;

            result.add(new LiveFleetTripItem(
                    trip.getId(),
                    routeCode,
                    routeName,
                    serviceType,
                    vehicleCode,
                    trip.getCapacity(),
                    avgSpeed,
                    fuelCostPerKm,
                    lat,
                    lng,
                    speedKmh,
                    fuelLevelPct,
                    currentStopOrder,
                    headingDeg,
                    hasLive,
                    trafficJam,
                    lowFuel,
                    trip.getDepartureTime(),
                    tt != null ? tt.getUpdatedAt() : null,
                    stops,
                    effectiveStatus,
                    effectivePhase,
                    progressKm,
                    totalDistanceKm,
                    remainingDwellSec
            ));
        }
        return result;
    }

    private Map<UUID, List<RouteStop>> loadStopsByRoute(List<Trip> trips) {
        List<UUID> routeIds = trips.stream()
                .map(Trip::getRoute)
                .filter(r -> r != null)
                .map(Route::getId)
                .distinct()
                .toList();
        Map<UUID, List<RouteStop>> map = new HashMap<>();
        if (routeIds.isEmpty()) {
            return map;
        }
        for (RouteStop rs : routeStopRepo.findByRouteIdInOrderByStopOrderAsc(routeIds)) {
            map.computeIfAbsent(rs.getRoute().getId(), ignored -> new ArrayList<>()).add(rs);
        }
        return map;
    }

    private List<ActiveTripStopItem> toStopItems(Trip trip, Map<UUID, List<RouteStop>> stopsByRoute) {
        if (trip.getRoute() != null) {
            List<RouteStop> routeStops = stopsByRoute.getOrDefault(trip.getRoute().getId(), List.of());
            if (!routeStops.isEmpty()) {
                return routeStops.stream().map(rs -> {
                    Location loc = rs.getLocation();
                    return new ActiveTripStopItem(
                            rs.getStopOrder(),
                            loc.getId(),
                            loc.getName(),
                            loc.getKind().name(),
                            loc.getLat(),
                            loc.getLng(),
                            rs.getDistanceFromStartKm()
                    );
                }).toList();
            }
        }
        Location origin = trip.getOrigin();
        Location dest = trip.getDestination();
        return List.of(
                new ActiveTripStopItem(1, origin.getId(), origin.getName(), origin.getKind().name(), origin.getLat(), origin.getLng(), 0.0),
                new ActiveTripStopItem(2, dest.getId(), dest.getName(), dest.getKind().name(), dest.getLat(), dest.getLng(), 5.0)
        );
    }

    /**
     * Resolves the idle depot coordinates (FPTU Campus) so non-fresh DEPOT_IDLE trips
     * report parked at the campus depot rather than the route's outer origin stop.
     */
    private double[] resolveDepotCoordinates(Trip trip, List<ActiveTripStopItem> stops) {
        Location dest = trip.getDestination();
        if (dest != null && dest.getKind() == LocationKind.CAMPUS && dest.getLat() != null && dest.getLng() != null) {
            return new double[]{dest.getLat(), dest.getLng()};
        }
        Location orig = trip.getOrigin();
        if (orig != null && orig.getKind() == LocationKind.CAMPUS && orig.getLat() != null && orig.getLng() != null) {
            return new double[]{orig.getLat(), orig.getLng()};
        }
        for (ActiveTripStopItem stop : stops) {
            if ("CAMPUS".equalsIgnoreCase(stop.kind()) && stop.lat() != null && stop.lng() != null) {
                return new double[]{stop.lat(), stop.lng()};
            }
        }
        return new double[]{DEFAULT_DEPOT_LAT, DEFAULT_DEPOT_LNG};
    }

    private String resolveVehicleCode(Trip trip, Vehicle vehicle) {
        if (trip.getVehicleCode() != null && !trip.getVehicleCode().isBlank()) {
            return trip.getVehicleCode();
        }
        if (vehicle != null && vehicle.getVehicleCode() != null && !vehicle.getVehicleCode().isBlank()) {
            return vehicle.getVehicleCode();
        }
        return "00";
    }

    private static String normalizeUpperToken(String raw, int maxLen) {
        if (raw == null) return null;
        String trimmed = raw.trim().toUpperCase();
        if (trimmed.isEmpty()) return null;
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }
}
