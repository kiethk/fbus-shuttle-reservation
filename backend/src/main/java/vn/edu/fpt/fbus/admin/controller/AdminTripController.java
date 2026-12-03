package vn.edu.fpt.fbus.admin.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.admin.service.AdminDemoService;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.trip.dto.TripReservationCount;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.entity.Vehicle;
import vn.edu.fpt.fbus.trip.enums.RouteMode;
import vn.edu.fpt.fbus.trip.repository.RouteRepository;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.trip.repository.VehicleRepository;
import vn.edu.fpt.fbus.user.entity.User;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
public class AdminTripController {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final List<ReservationStatus> COUNTED_STATUSES = List.of(
            ReservationStatus.CONFIRMED,
            ReservationStatus.BOARDED,
            ReservationStatus.WAITLISTED,
            ReservationStatus.PENDING_PAYMENT
    );

    private final RouteRepository routeRepo;
    private final RouteStopRepository routeStopRepo;
    private final VehicleRepository vehicleRepo;
    private final TripRepository tripRepo;
    private final ReservationRepository reservationRepo;
    private final AdminDemoService adminDemoService;

    public AdminTripController(
            RouteRepository routeRepo,
            RouteStopRepository routeStopRepo,
            VehicleRepository vehicleRepo,
            TripRepository tripRepo,
            ReservationRepository reservationRepo,
            AdminDemoService adminDemoService) {
        this.routeRepo = routeRepo;
        this.routeStopRepo = routeStopRepo;
        this.vehicleRepo = vehicleRepo;
        this.tripRepo = tripRepo;
        this.reservationRepo = reservationRepo;
        this.adminDemoService = adminDemoService;
    }

    @GetMapping("/trips/catalog")
    @Transactional(readOnly = true)
    public Map<String, Object> catalog() {
        List<Route> routes = routeRepo.findAllByActiveTrueAndModeOrderByCodeAsc(RouteMode.FBUS);
        List<UUID> routeIds = routes.stream().map(Route::getId).toList();
        Map<UUID, List<RouteStop>> stopsByRoute = new HashMap<>();
        if (!routeIds.isEmpty()) {
            for (RouteStop rs : routeStopRepo.findByRouteIdInOrderByStopOrderAsc(routeIds)) {
                stopsByRoute.computeIfAbsent(rs.getRoute().getId(), k -> new ArrayList<>()).add(rs);
            }
        }

        List<Map<String, Object>> routeDtos = new ArrayList<>();
        for (Route r : routes) {
            List<RouteStop> stops = stopsByRoute.getOrDefault(r.getId(), List.of());
            UUID originId = stops.isEmpty() ? null : stops.getFirst().getLocation().getId();
            UUID destId = stops.isEmpty() ? null : stops.getLast().getLocation().getId();
            String originName = stops.isEmpty() ? "" : stops.getFirst().getLocation().getName();
            String destName = stops.isEmpty() ? "" : stops.getLast().getLocation().getName();
            int durationMins = stops.stream()
                    .mapToInt(RouteStop::getEstimatedOffsetMins)
                    .max()
                    .orElse(30);

            Map<String, Object> dto = new LinkedHashMap<>();
            dto.put("id", r.getId());
            dto.put("code", r.getCode());
            dto.put("name", r.getName());
            dto.put("originId", originId);
            dto.put("destinationId", destId);
            dto.put("originName", originName);
            dto.put("destinationName", destName);
            dto.put("stopCount", stops.size());
            dto.put("durationMins", durationMins > 0 ? durationMins : 30);
            routeDtos.add(dto);
        }

        List<Map<String, Object>> vehicleDtos = vehicleRepo.findAllByActiveTrueOrderByVehicleCodeAsc()
                .stream()
                .map(v -> {
                    Map<String, Object> dto = new LinkedHashMap<>();
                    dto.put("id", v.getId());
                    dto.put("vehicleCode", v.getVehicleCode());
                    dto.put("licensePlate", v.getLicensePlate());
                    dto.put("capacity", v.getCapacity());
                    return dto;
                })
                .toList();

        return Map.of(
                "routes", routeDtos,
                "vehicles", vehicleDtos
        );
    }

    @GetMapping("/trips")
    @Transactional(readOnly = true)
    public Map<String, Object> listByDate(@RequestParam(name = "date") String dateStr) {
        LocalDate date;
        try {
            date = LocalDate.parse(dateStr.trim());
        } catch (DateTimeParseException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Ngày không đúng định dạng YYYY-MM-DD");
        }

        Instant start = date.atStartOfDay(VN_ZONE).toInstant();
        Instant end = date.plusDays(1).atStartOfDay(VN_ZONE).toInstant();
        List<Trip> trips = tripRepo.findCoordinatorTripsByRange(start, end, null);

        List<UUID> routeIds = trips.stream()
                .map(Trip::getRoute)
                .filter(r -> r != null)
                .map(Route::getId)
                .distinct()
                .toList();
        Map<UUID, Integer> routeDurationMap = new HashMap<>();
        if (!routeIds.isEmpty()) {
            for (RouteStop rs : routeStopRepo.findByRouteIdInOrderByStopOrderAsc(routeIds)) {
                routeDurationMap.merge(rs.getRoute().getId(), rs.getEstimatedOffsetMins(), Math::max);
            }
        }

        List<UUID> tripIds = trips.stream().map(Trip::getId).toList();
        Map<UUID, EnumMap<ReservationStatus, Long>> countsByTrip = new HashMap<>();
        if (!tripIds.isEmpty()) {
            for (TripReservationCount c : reservationRepo.findCountsByTripIds(tripIds, COUNTED_STATUSES)) {
                countsByTrip.computeIfAbsent(c.tripId(), ignored -> new EnumMap<>(ReservationStatus.class))
                        .put(c.status(), c.count());
            }
        }

        List<Map<String, Object>> items = new ArrayList<>();
        for (Trip t : trips) {
            EnumMap<ReservationStatus, Long> counts = countsByTrip.get(t.getId());
            long boarded = counts != null ? counts.getOrDefault(ReservationStatus.BOARDED, 0L) : 0L;
            long confirmedOnly = counts != null ? counts.getOrDefault(ReservationStatus.CONFIRMED, 0L) : 0L;
            long pending = counts != null ? counts.getOrDefault(ReservationStatus.PENDING_PAYMENT, 0L) : 0L;
            long confirmed = confirmedOnly + boarded;
            long occupied = confirmed + pending;
            long waiting = counts != null ? counts.getOrDefault(ReservationStatus.WAITLISTED, 0L) : 0L;

            Map<String, Object> originMap = new LinkedHashMap<>();
            originMap.put("id", t.getOrigin().getId());
            originMap.put("name", t.getOrigin().getName());
            originMap.put("kind", t.getOrigin().getKind().name());
            originMap.put("addressNote", t.getOrigin().getAddressNote());

            Map<String, Object> destMap = new LinkedHashMap<>();
            destMap.put("id", t.getDestination().getId());
            destMap.put("name", t.getDestination().getName());
            destMap.put("kind", t.getDestination().getKind().name());

            Route route = t.getRoute();
            Vehicle vehicle = t.getVehicle();
            int durMins = route != null ? routeDurationMap.getOrDefault(route.getId(), 30) : 30;

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", t.getId());
            item.put("origin", originMap);
            item.put("destination", destMap);
            item.put("departureTime", t.getDepartureTime().atZone(VN_ZONE).toOffsetDateTime());
            item.put("capacity", t.getCapacity());
            item.put("confirmedCount", confirmed);
            item.put("boardedCount", boarded);
            item.put("availableSeats", (int) Math.max(0L, (long) t.getCapacity() - occupied));
            item.put("waitlistCount", waiting);
            item.put("status", t.getStatus().name());
            item.put("boardingOpenedAt", t.getBoardingOpenedAt());
            item.put("backup", t.isBackup());
            item.put("routeId", route != null ? route.getId() : null);
            item.put("routeCode", route != null ? route.getCode() : null);
            item.put("routeName", route != null ? route.getName() : null);
            item.put("routeDurationMins", durMins > 0 ? durMins : 30);
            item.put("vehicleId", vehicle != null ? vehicle.getId() : null);
            item.put("vehicleCode", vehicle != null ? vehicle.getVehicleCode() : t.getVehicleCode());
            item.put("licensePlate", vehicle != null ? vehicle.getLicensePlate() : null);
            item.put("currentBoardingStopOrder", t.getCurrentBoardingStopOrder());
            items.add(item);
        }

        return Map.of("trips", items);
    }

    @PostMapping("/demo/prepare")
    public Map<String, Object> prepareDemo(@AuthenticationPrincipal User admin) {
        return adminDemoService.prepareDemoWindow(admin);
    }
}
