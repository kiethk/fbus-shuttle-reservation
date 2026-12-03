package vn.edu.fpt.fbus.trip.controller;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.trip.dto.RouteSummaryResponse;
import vn.edu.fpt.fbus.trip.dto.VehicleSummaryResponse;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.repository.RouteRepository;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.VehicleRepository;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class FleetCatalogController {

    private final RouteRepository routeRepo;
    private final RouteStopRepository routeStopRepo;
    private final VehicleRepository vehicleRepo;

    public FleetCatalogController(
            RouteRepository routeRepo,
            RouteStopRepository routeStopRepo,
            VehicleRepository vehicleRepo) {
        this.routeRepo = routeRepo;
        this.routeStopRepo = routeStopRepo;
        this.vehicleRepo = vehicleRepo;
    }

    @GetMapping("/routes")
    @Transactional(readOnly = true)
    public Map<String, List<RouteSummaryResponse>> listRoutes() {
        List<Route> routes = routeRepo.findAllByActiveTrueOrderByCodeAsc();
        List<UUID> routeIds = routes.stream().map(Route::getId).toList();
        Map<UUID, List<String>> stopNamesByRoute = new HashMap<>();
        if (!routeIds.isEmpty()) {
            for (RouteStop rs : routeStopRepo.findByRouteIdInOrderByStopOrderAsc(routeIds)) {
                stopNamesByRoute
                        .computeIfAbsent(rs.getRoute().getId(), ignored -> new ArrayList<>())
                        .add(rs.getLocation().getName());
            }
        }
        List<RouteSummaryResponse> items = routes.stream().map(r -> new RouteSummaryResponse(
                r.getId(),
                r.getCode(),
                r.getName(),
                r.getMode().name(),
                r.getServiceType().name(),
                r.getTotalDistanceKm(),
                r.getBaseFareVnd(),
                r.getHeadwayMins(),
                stopNamesByRoute.getOrDefault(r.getId(), List.of())
        )).toList();
        return Map.of("routes", items);
    }

    @GetMapping("/vehicles")
    @Transactional(readOnly = true)
    public Map<String, List<VehicleSummaryResponse>> listVehicles() {
        List<VehicleSummaryResponse> items = vehicleRepo.findAllByActiveTrueOrderByVehicleCodeAsc().stream()
                .map(v -> new VehicleSummaryResponse(
                        v.getId(),
                        v.getVehicleCode(),
                        v.getLicensePlate(),
                        v.getCapacity(),
                        v.getAvgSpeedKmh(),
                        v.getFuelCostPerKm(),
                        v.getFuelLevelPct()
                ))
                .toList();
        return Map.of("vehicles", items);
    }
}
