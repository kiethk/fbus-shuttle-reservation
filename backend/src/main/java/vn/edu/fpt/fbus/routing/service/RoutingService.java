package vn.edu.fpt.fbus.routing.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.admin.service.SystemConfigService;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.pass.repository.MonthlyPassRepository;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.reservation.service.SegmentOccupancyHelper;
import vn.edu.fpt.fbus.routing.dto.RouteCoordinate;
import vn.edu.fpt.fbus.routing.dto.RouteStopPoint;
import vn.edu.fpt.fbus.routing.dto.RoutingLegItem;
import vn.edu.fpt.fbus.routing.dto.RoutingOptionItem;
import vn.edu.fpt.fbus.routing.dto.RoutingSuggestResponse;
import vn.edu.fpt.fbus.telemetry.entity.TripTelemetry;
import vn.edu.fpt.fbus.telemetry.repository.TripTelemetryRepository;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.entity.Vehicle;
import vn.edu.fpt.fbus.trip.enums.RouteMode;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.LocationRepository;
import vn.edu.fpt.fbus.trip.repository.RouteRepository;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.user.entity.User;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.*;

@Service
public class RoutingService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final UUID START_VIRTUAL_ID = UUID.fromString("00000000-0000-0000-0000-000000000000");
    private static final UUID END_VIRTUAL_ID = UUID.fromString("00000000-0000-0000-0000-000000000002");
    private static final double WALK_SPEED_KMH = 4.5;
    private static final double ACCESS_VEHICLE_SPEED_KMH = 25.0;
    private static final double MAX_REALISTIC_WALK_KM = 1.0;
    private static final double INTER_STOP_WALK_KM = 0.85;
    private static final double START_PRIMARY_WALK_KM = 3.5;
    private static final double START_MAX_WALK_KM = 5.0;
    private static final List<ReservationStatus> OCCUPIED_STATUSES =
            List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.BOARDED);

    /**
     * Official HCMC Metro Line 1 (Bến Thành <-> Bến xe Suối Tiên) single-trip cash fare matrix
     * in thousands of VND, per Decision 5327/QĐ-UBND (UBND TP.HCM, 21/11/2024).
     * Cashless payment (card / e-wallet / HURC app) is 1,000 VND cheaper per trip (6k-19k).
     * Index 0..13 matches METRO-L1 stop_order 1..14.
     */
    private static final int[][] METRO_L1_CASH_FARE_K = {
            // 1   2   3   4   5   6   7   8   9  10  11  12  13  14
            {  0,  7,  7,  7,  7,  7,  7,  9, 10, 12, 14, 16, 18, 20 }, // 1. Bến Thành
            {  7,  0,  7,  7,  7,  7,  7,  8, 10, 11, 13, 16, 17, 20 }, // 2. Nhà Hát TP
            {  7,  7,  0,  7,  7,  7,  7,  7,  9, 10, 12, 15, 16, 18 }, // 3. Ba Son
            {  7,  7,  7,  0,  7,  7,  7,  7,  7,  8, 10, 13, 14, 17 }, // 4. CV Văn Thánh
            {  7,  7,  7,  7,  0,  7,  7,  7,  7,  7,  9, 12, 13, 16 }, // 5. Tân Cảng
            {  7,  7,  7,  7,  7,  0,  7,  7,  7,  7,  8, 10, 12, 14 }, // 6. Thảo Điền
            {  7,  7,  7,  7,  7,  7,  0,  7,  7,  7,  7,  9, 11, 13 }, // 7. An Phú
            {  9,  8,  7,  7,  7,  7,  7,  0,  7,  7,  7,  8,  9, 11 }, // 8. Rạch Chiếc
            { 10, 10,  9,  7,  7,  7,  7,  7,  0,  7,  7,  7,  8, 10 }, // 9. Phước Long
            { 12, 11, 10,  8,  7,  7,  7,  7,  7,  0,  7,  7,  7,  8 }, // 10. Bình Thái
            { 14, 13, 12, 10,  9,  8,  7,  7,  7,  7,  0,  7,  7,  7 }, // 11. Thủ Đức
            { 16, 16, 15, 13, 12, 10,  9,  8,  7,  7,  7,  0,  7,  7 }, // 12. Khu CNC
            { 18, 17, 16, 14, 13, 12, 11,  9,  8,  7,  7,  7,  0,  7 }, // 13. ĐH Quốc Gia
            { 20, 20, 18, 17, 16, 14, 13, 11, 10,  8,  7,  7,  7,  0 }, // 14. BX Suối Tiên
    };

    private final LocationRepository locationRepo;
    private final RouteRepository routeRepo;
    private final RouteStopRepository routeStopRepo;
    private final TripRepository tripRepo;
    private final ReservationRepository reservationRepo;
    private final TripTelemetryRepository telemetryRepo;
    private final MonthlyPassRepository passRepo;
    private final SystemConfigService configService;

    public RoutingService(
            LocationRepository locationRepo,
            RouteRepository routeRepo,
            RouteStopRepository routeStopRepo,
            TripRepository tripRepo,
            ReservationRepository reservationRepo,
            TripTelemetryRepository telemetryRepo,
            MonthlyPassRepository passRepo,
            SystemConfigService configService) {
        this.locationRepo = locationRepo;
        this.routeRepo = routeRepo;
        this.routeStopRepo = routeStopRepo;
        this.tripRepo = tripRepo;
        this.reservationRepo = reservationRepo;
        this.telemetryRepo = telemetryRepo;
        this.passRepo = passRepo;
        this.configService = configService;
    }

    @Transactional(readOnly = true)
    public RoutingSuggestResponse suggest(
            User user,
            UUID fromLocationId,
            UUID toLocationId,
            Double fromLat,
            Double fromLng,
            String dateValue) {
        return suggest(user, fromLocationId, toLocationId, fromLat, fromLng, null, null, dateValue);
    }

    @Transactional(readOnly = true)
    public RoutingSuggestResponse suggest(
            User user,
            UUID fromLocationId,
            UUID toLocationId,
            Double fromLat,
            Double fromLng,
            Double toLat,
            Double toLng,
            String dateValue) {
        return suggest(user, fromLocationId, toLocationId, fromLat, fromLng, toLat, toLng, dateValue, null);
    }

    @Transactional(readOnly = true)
    public RoutingSuggestResponse suggest(
            User user,
            UUID fromLocationId,
            UUID toLocationId,
            Double fromLat,
            Double fromLng,
            Double toLat,
            Double toLng,
            String dateValue,
            String departureTimeValue) {

        Instant now = Instant.now();
        LocalDate targetDate = parseDateOrDefault(dateValue);
        LocalTime requestedTime = parseTimeOrNull(departureTimeValue);
        Instant windowStart = requestedTime != null
                ? targetDate.atTime(requestedTime).atZone(VN_ZONE).toInstant()
                : targetDate.atStartOfDay(VN_ZONE).toInstant();
        if (windowStart.isBefore(now.minus(Duration.ofMinutes(15)))) {
            windowStart = now.minus(Duration.ofMinutes(15));
        }
        Instant windowEnd = targetDate.plusDays(1).atStartOfDay(VN_ZONE).toInstant();
        if (!windowEnd.isAfter(windowStart)) {
            windowEnd = targetDate.plusDays(2).atStartOfDay(VN_ZONE).toInstant();
        }

        List<Location> activeLocations = locationRepo.findAllByActiveTrueOrderByNameAsc();
        Map<UUID, Location> locationById = new HashMap<>();
        for (Location loc : activeLocations) {
            locationById.put(loc.getId(), loc);
        }

        boolean userHasPass = hasActivePass(user, now);
        String nearestOriginNote = null;
        String nearestDestNote = null;

        boolean usingVirtualDest = toLocationId == null && toLat != null && toLng != null;
        UUID destNodeId;
        String destLabel;
        if (usingVirtualDest) {
            LocationDist nearestDest = findNearestStop(activeLocations, toLat, toLng);
            if (nearestDest == null) {
                return new RoutingSuggestResponse(
                        true,
                        "Điểm đến nằm ngoài vùng phục vụ F-BUS (cách trạm gần nhất hơn 5km).",
                        "Vị trí của bạn",
                        "Điểm đến đã chọn",
                        userHasPass,
                        List.of(),
                        null,
                        null
                );
            }
            destNodeId = nearestDest.loc.getId();
            destLabel = nearestDest.loc.getName();
            nearestDestNote = formatDestHint(nearestDest.loc.getName(), nearestDest.distKm);
        } else {
            Location destLocation = resolveDestination(toLocationId, activeLocations, locationById);
            destNodeId = destLocation.getId();
            destLabel = destLocation.getName();
        }

        boolean usingVirtualStart = fromLocationId == null && fromLat != null && fromLng != null;
        UUID startNodeId;
        String originLabel;

        if (usingVirtualStart) {
            LocationDist nearestOrigin = findNearestStop(activeLocations, fromLat, fromLng);
            if (nearestOrigin == null) {
                return new RoutingSuggestResponse(
                        true,
                        "Vị trí xuất phát nằm ngoài vùng phục vụ F-BUS (cách trạm gần nhất hơn 5km).",
                        "Vị trí của bạn",
                        destLabel,
                        userHasPass,
                        List.of(),
                        null,
                        nearestDestNote
                );
            }
            startNodeId = nearestOrigin.loc.getId();
            originLabel = nearestOrigin.loc.getName();
            nearestOriginNote = formatAccessHint(nearestOrigin.loc.getName(), nearestOrigin.distKm);
        } else {
            if (fromLocationId == null || !locationById.containsKey(fromLocationId)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng chọn điểm xuất phát hoặc vị trí trên bản đồ");
            }
            Location chosenOrigin = locationById.get(fromLocationId);
            startNodeId = fromLocationId;
            originLabel = chosenOrigin.getName();
            if (fromLat != null && fromLng != null && chosenOrigin.getLat() != null && chosenOrigin.getLng() != null) {
                double dist = SegmentOccupancyHelper.haversineKm(fromLat, fromLng, chosenOrigin.getLat(), chosenOrigin.getLng());
                nearestOriginNote = formatAccessHint(chosenOrigin.getName(), dist);
            }
        }

        if (startNodeId.equals(destNodeId)) {
            return new RoutingSuggestResponse(
                    false,
                    "Trạm gần điểm xuất phát trùng với điểm đến.",
                    originLabel,
                    destLabel,
                    userHasPass,
                    List.of(),
                    nearestOriginNote,
                    nearestDestNote
            );
        }

        int singleTripFare = configService.getInt("single_trip_price", 7000);
        int fbusUserFare = userHasPass ? 0 : singleTripFare;

        Map<UUID, List<GraphEdge>> graph = new HashMap<>();

        // 1. Inter-stop WALK transfer edges (<= 850m)
        for (int i = 0; i < activeLocations.size(); i++) {
            Location a = activeLocations.get(i);
            for (int j = i + 1; j < activeLocations.size(); j++) {
                Location b = activeLocations.get(j);
                double dist = SegmentOccupancyHelper.haversineKm(a.getLat(), a.getLng(), b.getLat(), b.getLng());
                if (dist <= INTER_STOP_WALK_KM) {
                    int walkMins = Math.max(2, (int) Math.round((dist / WALK_SPEED_KMH) * 60.0));
                    List<RouteCoordinate> pathAB = List.of(
                            new RouteCoordinate(a.getLat(), a.getLng()),
                            new RouteCoordinate(b.getLat(), b.getLng())
                    );
                    List<RouteCoordinate> pathBA = List.of(
                            new RouteCoordinate(b.getLat(), b.getLng()),
                            new RouteCoordinate(a.getLat(), a.getLng())
                    );
                    addEdge(graph, new GraphEdge(
                            a.getId(), b.getId(), "WALK", "WALK", "WALK", "Đi bộ chuyển trạm",
                            null, null, null, a.getName(), b.getName(), null, null,
                            0, round2(dist), walkMins, 0, 0, false, null, pathAB, null, null
                    ));
                    addEdge(graph, new GraphEdge(
                            b.getId(), a.getId(), "WALK", "WALK", "WALK", "Đi bộ chuyển trạm",
                            null, null, null, b.getName(), a.getName(), null, null,
                            0, round2(dist), walkMins, 0, 0, false, null, pathBA, null, null
                    ));
                }
            }
        }

        // 3. F-BUS edges from OPEN trips with available seats on segment
        List<Trip> openTrips = tripRepo.findOpenTripsInWindow(TripStatus.OPEN, windowStart, windowEnd);
        List<UUID> tripIds = openTrips.stream().map(Trip::getId).toList();
        Map<UUID, List<Reservation>> occupiedByTrip = new HashMap<>();
        if (!tripIds.isEmpty()) {
            for (Reservation r : reservationRepo.findByTripIdInAndStatusIn(tripIds, OCCUPIED_STATUSES)) {
                occupiedByTrip.computeIfAbsent(r.getTrip().getId(), ignored -> new ArrayList<>()).add(r);
            }
        }
        Map<UUID, TripTelemetry> telemetryByTrip = new HashMap<>();
        if (!tripIds.isEmpty()) {
            for (TripTelemetry tt : telemetryRepo.findAllByTripIdIn(tripIds)) {
                telemetryByTrip.put(tt.getTripId(), tt);
            }
        }

        List<Route> allRoutes = routeRepo.findAllByActiveTrueOrderByCodeAsc();
        Map<UUID, List<RouteStop>> stopsByRoute = new HashMap<>();
        List<UUID> allRouteIds = allRoutes.stream().map(Route::getId).toList();
        if (!allRouteIds.isEmpty()) {
            for (RouteStop rs : routeStopRepo.findByRouteIdInOrderByStopOrderAsc(allRouteIds)) {
                stopsByRoute.computeIfAbsent(rs.getRoute().getId(), ignored -> new ArrayList<>()).add(rs);
            }
        }

        for (Trip trip : openTrips) {
            Route route = trip.getRoute();
            if (route == null || route.getMode() != RouteMode.FBUS) {
                continue;
            }
            List<RouteStop> stops = stopsByRoute.getOrDefault(route.getId(), List.of());
            if (stops.size() < 2) {
                continue;
            }
            Vehicle v = trip.getVehicle();
            double avgSpeed = v != null ? v.getAvgSpeedKmh() : 38.0;
            int fuelCostPerKm = v != null ? v.getFuelCostPerKm() : 3500;
            int capacity = trip.getCapacity();
            String vCode = trip.getVehicleCode() != null ? trip.getVehicleCode() : (v != null ? v.getVehicleCode() : "01");

            TripTelemetry tt = telemetryByTrip.get(trip.getId());
            double speedFactor = 1.0;
            if (tt != null && tt.getSpeedKmh() != null && tt.getSpeedKmh() >= 4.0
                    && tt.getUpdatedAt().isAfter(now.minus(Duration.ofSeconds(120)))) {
                speedFactor = Math.max(0.6, Math.min(3.0, avgSpeed / tt.getSpeedKmh()));
            }

            List<Reservation> occupied = occupiedByTrip.getOrDefault(trip.getId(), List.of());
            double effectiveLoad = Math.max(8.0, capacity * 0.65);

            List<RouteCoordinate> fullRoutePath = new ArrayList<>();
            List<RouteStopPoint> fullRouteStops = new ArrayList<>();
            for (RouteStop rs : stops) {
                Location loc = rs.getLocation();
                if (loc.getLat() != null && loc.getLng() != null) {
                    fullRoutePath.add(new RouteCoordinate(loc.getLat(), loc.getLng()));
                    fullRouteStops.add(new RouteStopPoint(loc.getId(), loc.getName(), rs.getStopOrder(), loc.getLat(), loc.getLng()));
                }
            }

            for (int i = 0; i < stops.size(); i++) {
                RouteStop fromStop = stops.get(i);
                for (int j = i + 1; j < stops.size(); j++) {
                    RouteStop toStop = stops.get(j);
                    int maxOcc = SegmentOccupancyHelper.maxOccupiedOnRange(
                            occupied, fromStop.getStopOrder(), toStop.getStopOrder());
                    if (maxOcc >= capacity) {
                        continue;
                    }
                    double segDist = Math.max(0.5, toStop.getDistanceFromStartKm() - fromStop.getDistanceFromStartKm());
                    int baseMins = Math.max(3, toStop.getEstimatedOffsetMins() - fromStop.getEstimatedOffsetMins());
                    int etaMins = Math.max(3, (int) Math.round(baseMins * speedFactor));
                    int stopCount = j - i;
                    int fuelPerPassenger = (int) Math.round((segDist * fuelCostPerKm) / effectiveLoad);

                    List<RouteCoordinate> path = new ArrayList<>();
                    for (int k = i; k <= j; k++) {
                        Location loc = stops.get(k).getLocation();
                        if (loc.getLat() != null && loc.getLng() != null) {
                            path.add(new RouteCoordinate(loc.getLat(), loc.getLng()));
                        }
                    }

                    Instant boardTime = trip.getDepartureTime().plus(Duration.ofMinutes(fromStop.getEstimatedOffsetMins()));
                    addEdge(graph, new GraphEdge(
                            fromStop.getLocation().getId(),
                            toStop.getLocation().getId(),
                            "FBUS",
                            route.getServiceType().name(),
                            route.getCode(),
                            route.getName(),
                            trip.getId(),
                            vCode,
                            capacity,
                            fromStop.getLocation().getName(),
                            toStop.getLocation().getName(),
                            fromStop.getStopOrder(),
                            toStop.getStopOrder(),
                            stopCount,
                            round2(segDist),
                            etaMins,
                            fuelPerPassenger,
                            fbusUserFare,
                            true,
                            boardTime,
                            path,
                            fullRoutePath,
                            fullRouteStops
                    ));
                }
            }
        }

        // 4. METRO Line 1 bi-directional edges (reference fare & headway)
        for (Route route : allRoutes) {
            if (route.getMode() != RouteMode.METRO) {
                continue;
            }
            List<RouteStop> stops = stopsByRoute.getOrDefault(route.getId(), List.of());
            int waitMins = Math.max(3, route.getHeadwayMins() / 2);
            List<RouteCoordinate> fullMetroPath = new ArrayList<>();
            List<RouteStopPoint> fullMetroStops = new ArrayList<>();
            for (RouteStop rs : stops) {
                Location loc = rs.getLocation();
                if (loc.getLat() != null && loc.getLng() != null) {
                    fullMetroPath.add(new RouteCoordinate(loc.getLat(), loc.getLng()));
                    fullMetroStops.add(new RouteStopPoint(loc.getId(), loc.getName(), rs.getStopOrder(), loc.getLat(), loc.getLng()));
                }
            }
            for (int i = 0; i < stops.size(); i++) {
                for (int j = 0; j < stops.size(); j++) {
                    if (i == j) continue;
                    RouteStop fromStop = stops.get(i);
                    RouteStop toStop = stops.get(j);
                    double dist = Math.max(1.0, Math.abs(toStop.getDistanceFromStartKm() - fromStop.getDistanceFromStartKm()));
                    int travelMins = Math.max(3, Math.abs(toStop.getEstimatedOffsetMins() - fromStop.getEstimatedOffsetMins()));
                    int stopCount = Math.abs(j - i);
                    int metroFare = resolveMetroFareVnd(fromStop.getStopOrder(), toStop.getStopOrder(), dist, route.getBaseFareVnd());

                    List<RouteCoordinate> path = new ArrayList<>();
                    int step = i < j ? 1 : -1;
                    for (int k = i; k != j + step; k += step) {
                        Location loc = stops.get(k).getLocation();
                        if (loc.getLat() != null && loc.getLng() != null) {
                            path.add(new RouteCoordinate(loc.getLat(), loc.getLng()));
                        }
                    }

                    addEdge(graph, new GraphEdge(
                            fromStop.getLocation().getId(),
                            toStop.getLocation().getId(),
                            "METRO",
                            "METRO",
                            route.getCode(),
                            route.getName(),
                            null,
                            "METRO-1",
                            null,
                            fromStop.getLocation().getName(),
                            toStop.getLocation().getName(),
                            fromStop.getStopOrder(),
                            toStop.getStopOrder(),
                            stopCount,
                            round2(dist),
                            waitMins + travelMins,
                            0,
                            metroFare,
                            false,
                            null,
                            path,
                            fullMetroPath,
                            fullMetroStops
                    ));
                }
            }
        }

        List<RoutingOptionItem> options = new ArrayList<>();

        Instant referenceTime = (requestedTime != null || targetDate.equals(LocalDate.now(VN_ZONE)))
                ? (windowStart.isBefore(now) ? now : windowStart)
                : null;
        List<GraphEdge> fastestPath = stripBoundaryWalks(
                runDijkstra(graph, startNodeId, destNodeId, Strategy.FASTEST, false, referenceTime),
                usingVirtualStart,
                usingVirtualDest);
        List<GraphEdge> lowestCostPath = stripBoundaryWalks(
                runDijkstra(graph, startNodeId, destNodeId, Strategy.LOWEST_COST, false, referenceTime),
                usingVirtualStart,
                usingVirtualDest);

        // If a leading/trailing inter-stop WALK was stripped, update the self-transfer hint to the actual boarding/alighting stop
        List<GraphEdge> primaryPath = !fastestPath.isEmpty() ? fastestPath : lowestCostPath;
        if (!primaryPath.isEmpty()) {
            if (usingVirtualStart && fromLat != null && fromLng != null) {
                GraphEdge first = primaryPath.get(0);
                Location actualBoard = locationById.get(first.fromId);
                if (actualBoard != null && actualBoard.getLat() != null && actualBoard.getLng() != null) {
                    double d = SegmentOccupancyHelper.haversineKm(fromLat, fromLng, actualBoard.getLat(), actualBoard.getLng());
                    nearestOriginNote = formatAccessHint(actualBoard.getName(), d);
                    originLabel = actualBoard.getName();
                }
            }
            if (usingVirtualDest && toLat != null && toLng != null) {
                GraphEdge last = primaryPath.get(primaryPath.size() - 1);
                Location actualAlight = locationById.get(last.toId);
                if (actualAlight != null && actualAlight.getLat() != null && actualAlight.getLng() != null) {
                    double d = SegmentOccupancyHelper.haversineKm(actualAlight.getLat(), actualAlight.getLng(), toLat, toLng);
                    nearestDestNote = formatDestHint(actualAlight.getName(), d);
                    destLabel = actualAlight.getName();
                }
            }
        }

        boolean sameFastestAndCheapest = !fastestPath.isEmpty() && sameItinerary(fastestPath, lowestCostPath);
        if (!fastestPath.isEmpty()) {
            options.add(toOptionItem(
                    "FASTEST",
                    sameFastestAndCheapest ? "Nhanh & Rẻ nhất" : "Nhanh nhất",
                    sameFastestAndCheapest ? "Nhanh & Rẻ nhất" : "Nhanh nhất",
                    sameFastestAndCheapest
                            ? "Lộ trình vừa nhanh nhất vừa có giá vé thấp nhất cho bạn."
                            : "Tối ưu thời gian đến nơi ngắn nhất và ít dừng trạm nhất.",
                    fastestPath
            ));
        }

        if (!lowestCostPath.isEmpty() && !sameFastestAndCheapest) {
            options.add(toOptionItem(
                    "LOWEST_COST",
                    "Rẻ nhất",
                    "Rẻ nhất",
                    userHasPass
                            ? "Tận dụng Thẻ F-BUS (0đ) giúp tiết kiệm tối đa chi phí đi lại."
                            : "Ưu tiên mức giá vé thấp nhất cho ví tiền của bạn.",
                    lowestCostPath
            ));
        }

        return new RoutingSuggestResponse(
                false,
                options.isEmpty() ? "Hiện chưa có chuyến phù hợp trong khung giờ này." : "Đã tìm thấy " + options.size() + " phương án tối ưu.",
                originLabel,
                destLabel,
                userHasPass,
                options,
                nearestOriginNote,
                nearestDestNote
        );
    }

    private List<GraphEdge> runDijkstra(
            Map<UUID, List<GraphEdge>> graph,
            UUID startId,
            UUID destId,
            Strategy strategy,
            boolean requireMetro,
            Instant referenceTime) {

        record StateKey(UUID nodeId, boolean usedMetro) {}
        record QueueNode(StateKey key, double cost, int hops, GraphEdge lastEdge) {}

        Map<StateKey, Double> bestCost = new HashMap<>();
        Map<StateKey, StateKey> prevState = new HashMap<>();
        Map<StateKey, GraphEdge> prevEdge = new HashMap<>();

        StateKey startKey = new StateKey(startId, false);
        bestCost.put(startKey, 0.0);

        PriorityQueue<QueueNode> pq = new PriorityQueue<>(Comparator.comparingDouble(QueueNode::cost));
        pq.add(new QueueNode(startKey, 0.0, 0, null));

        StateKey bestTarget = null;
        double bestTargetCost = Double.MAX_VALUE;

        while (!pq.isEmpty()) {
            QueueNode cur = pq.poll();
            if (cur.cost > bestCost.getOrDefault(cur.key, Double.MAX_VALUE)) {
                continue;
            }
            if (cur.key.nodeId().equals(destId) && (!requireMetro || cur.key.usedMetro())) {
                bestTarget = cur.key;
                bestTargetCost = cur.cost;
                break;
            }
            if (cur.hops >= 5) {
                continue;
            }

            for (GraphEdge edge : graph.getOrDefault(cur.key.nodeId(), List.of())) {
                // Prevent consecutive WALK/ACCESS edges (never take GrabBike to a station then walk to another stop)
                boolean lastIsAccess = cur.lastEdge != null && ("WALK".equals(cur.lastEdge.mode) || "ACCESS".equals(cur.lastEdge.mode));
                boolean nextIsAccess = "WALK".equals(edge.mode) || "ACCESS".equals(edge.mode);
                if (lastIsAccess && nextIsAccess) {
                    continue;
                }
                if (cur.lastEdge != null && "METRO".equals(cur.lastEdge.mode) && "METRO".equals(edge.mode)) {
                    continue;
                }
                // Time-feasibility & real transfer wait cost between 2 F-BUS trips
                long fbusTransferWaitMins = 0;
                boolean isFbusTransfer = cur.lastEdge != null && "FBUS".equals(cur.lastEdge.mode) && "FBUS".equals(edge.mode);
                if (isFbusTransfer) {
                    if (cur.lastEdge.departureTime != null && edge.departureTime != null) {
                        Instant leg1Arrive = cur.lastEdge.departureTime.plus(Duration.ofMinutes(cur.lastEdge.durationMins));
                        long gapMins = Duration.between(leg1Arrive, edge.departureTime).toMinutes();
                        if (gapMins < 5 || gapMins > 45) {
                            continue;
                        }
                        fbusTransferWaitMins = gapMins;
                    } else {
                        fbusTransferWaitMins = 12;
                    }
                }

                double edgeWeight = edgeWeight(edge, strategy);
                if (isFbusTransfer) {
                    // Always account for actual transfer wait + switching friction so direct 1-bus routes beat unnecessary 2-bus transfers
                    edgeWeight += (strategy == Strategy.FASTEST
                            ? (fbusTransferWaitMins + 5.0)
                            : (fbusTransferWaitMins * 25.0 + 30000.0));
                } else {
                    boolean isFirstTransitLeg = cur.lastEdge == null
                            || "WALK".equals(cur.lastEdge.mode)
                            || "ACCESS".equals(cur.lastEdge.mode);
                    if (referenceTime != null && isFirstTransitLeg
                            && "FBUS".equals(edge.mode) && edge.departureTime != null) {
                        long initialWaitMins = Math.max(0L, Duration.between(referenceTime, edge.departureTime).toMinutes());
                        edgeWeight += (strategy == Strategy.FASTEST
                                ? initialWaitMins
                                : (initialWaitMins * 25.0));
                    }
                    if (cur.lastEdge != null && !cur.lastEdge.mode.equals(edge.mode)) {
                        edgeWeight += (strategy == Strategy.FASTEST ? 4.0 : 200.0);
                    }
                }

                StateKey nextKey = new StateKey(edge.toId, cur.key.usedMetro() || "METRO".equals(edge.mode));
                double nextCost = cur.cost + edgeWeight;
                if (nextCost < bestCost.getOrDefault(nextKey, Double.MAX_VALUE)) {
                    bestCost.put(nextKey, nextCost);
                    prevState.put(nextKey, cur.key);
                    prevEdge.put(nextKey, edge);
                    pq.add(new QueueNode(nextKey, nextCost, cur.hops + 1, edge));
                }
            }
        }

        if (bestTarget == null || bestTargetCost == Double.MAX_VALUE) {
            return List.of();
        }
        LinkedList<GraphEdge> path = new LinkedList<>();
        StateKey curr = bestTarget;
        while (prevEdge.containsKey(curr)) {
            path.addFirst(prevEdge.get(curr));
            curr = prevState.get(curr);
        }
        return path;
    }

    private double edgeWeight(GraphEdge edge, Strategy strategy) {
        return switch (strategy) {
            case FASTEST -> edge.durationMins
                    + ("ACCESS".equals(edge.mode) ? edge.distanceKm * 4.0 : 0.0)
                    + ("METRO".equals(edge.mode) ? 0.0 : edge.stopCount * 1.5)
                    + ("EXPRESS".equals(edge.serviceType) ? -1.5 : 0.0);
            case LOWEST_COST -> (edge.ticketCostVnd * 10.0)
                    + ("ACCESS".equals(edge.mode) ? edge.distanceKm * 15000.0 : 0.0)
                    + (edge.durationMins * 25.0)
                    + (edge.fuelCostVnd * 0.05);
            case BALANCED_MULTIMODAL -> (edge.durationMins * 120.0) + (edge.ticketCostVnd * 0.15) + (edge.stopCount * 60.0);
        };
    }

    private boolean sameItinerary(List<GraphEdge> a, List<GraphEdge> b) {
        if (a.size() != b.size()) return false;
        for (int i = 0; i < a.size(); i++) {
            GraphEdge ea = a.get(i);
            GraphEdge eb = b.get(i);
            if (!Objects.equals(ea.mode, eb.mode)
                    || !Objects.equals(ea.routeCode, eb.routeCode)
                    || !Objects.equals(ea.fromId, eb.fromId)
                    || !Objects.equals(ea.toId, eb.toId)) {
                return false;
            }
        }
        return true;
    }

    private RoutingOptionItem toOptionItem(
            String strategy,
            String label,
            String badge,
            String summary,
            List<GraphEdge> edges) {
        double totalDist = 0.0;
        int totalEta = 0;
        int totalStops = 0;
        int totalFuel = 0;
        int totalTicket = 0;
        boolean includesMetro = false;

        List<RoutingLegItem> legs = new ArrayList<>();
        for (GraphEdge e : edges) {
            totalDist += e.distanceKm;
            totalEta += e.durationMins;
            totalStops += e.stopCount;
            totalFuel += e.fuelCostVnd;
            totalTicket += e.ticketCostVnd;
            if ("METRO".equals(e.mode)) {
                includesMetro = true;
            }
            legs.add(new RoutingLegItem(
                    e.mode, e.serviceType, e.routeCode, e.routeName,
                    e.tripId, e.vehicleCode, e.vehicleCapacity,
                    e.fromId.equals(START_VIRTUAL_ID) ? null : e.fromId,
                    e.fromName,
                    e.toId.equals(END_VIRTUAL_ID) ? null : e.toId,
                    e.toName,
                    e.boardingStopOrder, e.alightingStopOrder,
                    e.stopCount, e.distanceKm, e.durationMins,
                    e.fuelCostVnd, e.ticketCostVnd, e.bookableInApp,
                    e.departureTime, e.path, e.fullRoutePath, e.fullRouteStops
            ));
        }

        return new RoutingOptionItem(
                strategy, label, badge, summary,
                round2(totalDist), totalEta, totalStops, totalFuel, totalTicket,
                includesMetro, legs
        );
    }

    private List<GraphEdge> stripBoundaryWalks(List<GraphEdge> path, boolean stripStart, boolean stripEnd) {
        if (path.isEmpty()) return path;
        int start = 0;
        int end = path.size();
        while (stripStart && start < end - 1 && "WALK".equals(path.get(start).mode)) {
            start++;
        }
        while (stripEnd && end - 1 > start && "WALK".equals(path.get(end - 1).mode)) {
            end--;
        }
        return path.subList(start, end);
    }

    private String formatAccessHint(String stopName, double distKm) {
        return String.format("Tự di chuyển tới trạm %s (cách ~%.1f km)", stopName, distKm);
    }

    private String formatDestHint(String stopName, double distKm) {
        return String.format("Từ trạm %s tự di chuyển tới điểm đến (cách ~%.1f km)", stopName, distKm);
    }

    private LocationDist findNearestStop(List<Location> activeLocations, double lat, double lng) {
        LocationDist best = null;
        for (Location loc : activeLocations) {
            if (loc.getLat() == null || loc.getLng() == null) continue;
            double dist = SegmentOccupancyHelper.haversineKm(lat, lng, loc.getLat(), loc.getLng());
            if (dist <= START_MAX_WALK_KM && (best == null || dist < best.distKm)) {
                best = new LocationDist(loc, dist);
            }
        }
        return best;
    }

    private Location resolveDestination(UUID toLocationId, List<Location> activeLocations, Map<UUID, Location> byId) {
        if (toLocationId != null && byId.containsKey(toLocationId)) {
            return byId.get(toLocationId);
        }
        return activeLocations.stream()
                .filter(l -> "FPTU Campus".equalsIgnoreCase(l.getName()))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Không tìm thấy điểm đến"));
    }

    private LocalDate parseDateOrDefault(String dateValue) {
        if (dateValue == null || dateValue.isBlank()) {
            return LocalDate.now(VN_ZONE);
        }
        try {
            return LocalDate.parse(dateValue);
        } catch (DateTimeParseException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Ngày không hợp lệ");
        }
    }

    private LocalTime parseTimeOrNull(String timeValue) {
        if (timeValue == null || timeValue.isBlank()) {
            return null;
        }
        try {
            return LocalTime.parse(timeValue.trim());
        } catch (DateTimeParseException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Giờ khởi hành không hợp lệ (HH:mm)");
        }
    }

    private boolean hasActivePass(User user, Instant now) {
        if (user == null) {
            return false;
        }
        return passRepo.findTopByUserIdOrderByValidUntilDesc(user.getId())
                .map(p -> !p.getValidUntil().isBefore(now))
                .orElse(false);
    }

    private void addEdge(Map<UUID, List<GraphEdge>> graph, GraphEdge edge) {
        graph.computeIfAbsent(edge.fromId, ignored -> new ArrayList<>()).add(edge);
    }

    private int resolveMetroFareVnd(int fromStopOrder, int toStopOrder, double distKm, int fallbackCapVnd) {
        int i = fromStopOrder - 1;
        int j = toStopOrder - 1;
        if (i >= 0 && i < METRO_L1_CASH_FARE_K.length && j >= 0 && j < METRO_L1_CASH_FARE_K.length && i != j) {
            return METRO_L1_CASH_FARE_K[i][j] * 1000;
        }
        int cap = fallbackCapVnd > 0 ? fallbackCapVnd : 20000;
        int approx = distKm <= 6.8 ? 7000 : (int) Math.min(cap, 7000 + Math.round((distKm - 6.8) * 1000.0));
        return Math.max(7000, approx);
    }

    private double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private enum Strategy {
        FASTEST, LOWEST_COST, BALANCED_MULTIMODAL
    }

    private record LocationDist(Location loc, double distKm) {}

    private record GraphEdge(
            UUID fromId,
            UUID toId,
            String mode,
            String serviceType,
            String routeCode,
            String routeName,
            UUID tripId,
            String vehicleCode,
            Integer vehicleCapacity,
            String fromName,
            String toName,
            Integer boardingStopOrder,
            Integer alightingStopOrder,
            int stopCount,
            double distanceKm,
            int durationMins,
            int fuelCostVnd,
            int ticketCostVnd,
            boolean bookableInApp,
            Instant departureTime,
            List<RouteCoordinate> path,
            List<RouteCoordinate> fullRoutePath,
            List<RouteStopPoint> fullRouteStops
    ) {}
}
