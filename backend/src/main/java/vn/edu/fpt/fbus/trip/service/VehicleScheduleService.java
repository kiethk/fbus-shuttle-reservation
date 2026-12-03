package vn.edu.fpt.fbus.trip.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.entity.Vehicle;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.trip.repository.VehicleRepository;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Service
public class VehicleScheduleService {

    public static final int DEFAULT_DURATION_MINS = 30;
    public static final int TURNAROUND_BUFFER_MINS = 15;
    private static final Set<String> SPARE_VEHICLE_CODES = Set.of("19", "20");
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter HHMM_FMT =
            DateTimeFormatter.ofPattern("HH:mm").withZone(VN_ZONE);

    private final TripRepository tripRepo;
    private final RouteStopRepository routeStopRepo;
    private final VehicleRepository vehicleRepo;

    public VehicleScheduleService(
            TripRepository tripRepo,
            RouteStopRepository routeStopRepo,
            VehicleRepository vehicleRepo) {
        this.tripRepo = tripRepo;
        this.routeStopRepo = routeStopRepo;
        this.vehicleRepo = vehicleRepo;
    }

    public int resolveRouteDurationMins(Route route) {
        if (route == null) {
            return DEFAULT_DURATION_MINS;
        }
        List<RouteStop> stops = routeStopRepo.findByRouteIdOrderByStopOrderAsc(route.getId());
        int maxOffset = stops.stream()
                .mapToInt(RouteStop::getEstimatedOffsetMins)
                .max()
                .orElse(0);
        return maxOffset > 0 ? maxOffset : DEFAULT_DURATION_MINS;
    }

    public void assertNoVehicleConflict(
            Vehicle vehicle,
            Instant departureTime,
            Route route,
            UUID excludeTripId) {
        if (vehicle == null || departureTime == null) {
            return;
        }
        int newDuration = resolveRouteDurationMins(route);
        Instant newEnd = departureTime.plus(Duration.ofMinutes((long) newDuration + TURNAROUND_BUFFER_MINS));

        Trip conflict = findConflictingTrip(vehicle.getId(), departureTime, newEnd, excludeTripId);
        if (conflict != null) {
            int existingDur = resolveRouteDurationMins(conflict.getRoute());
            Instant existingEnd = conflict.getDepartureTime()
                    .plus(Duration.ofMinutes((long) existingDur + TURNAROUND_BUFFER_MINS));
            String label = conflict.getRoute() != null
                    ? conflict.getRoute().getCode()
                    : conflict.getOrigin().getName();
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "Xe " + vehicle.getVehicleCode() + " bị trùng lịch với chuyến " + label
                            + " lúc " + HHMM_FMT.format(conflict.getDepartureTime())
                            + " (dự kiến trống sau " + HHMM_FMT.format(existingEnd)
                            + "). Vui lòng chọn khung giờ khác hoặc đổi sang Xe dự phòng (Xe 19 / Xe 20)."
            );
        }
    }

    public boolean isVehicleFreeAt(
            Vehicle vehicle,
            Instant departureTime,
            Route route,
            UUID excludeTripId) {
        if (vehicle == null || departureTime == null) {
            return false;
        }
        int newDuration = resolveRouteDurationMins(route);
        Instant newEnd = departureTime.plus(Duration.ofMinutes((long) newDuration + TURNAROUND_BUFFER_MINS));
        return findConflictingTrip(vehicle.getId(), departureTime, newEnd, excludeTripId) == null;
    }

    public Optional<Vehicle> findBestAvailableVehicle(
            Instant departureTime,
            Route route,
            int minCapacity,
            boolean preferSpare) {
        List<Vehicle> active = vehicleRepo.findAllByActiveTrueOrderByVehicleCodeAsc();
        Comparator<Vehicle> comparator = Comparator
                .comparing((Vehicle v) -> {
                    boolean isSpare = SPARE_VEHICLE_CODES.contains(v.getVehicleCode());
                    return preferSpare ? (isSpare ? 0 : 1) : (isSpare ? 1 : 0);
                })
                .thenComparingInt(Vehicle::getCapacity)
                .thenComparing(Vehicle::getVehicleCode);

        return active.stream()
                .filter(v -> v.getCapacity() >= minCapacity)
                .filter(v -> isVehicleFreeAt(v, departureTime, route, null))
                .min(comparator);
    }

    private Trip findConflictingTrip(
            UUID vehicleId,
            Instant newStart,
            Instant newEnd,
            UUID excludeTripId) {
        List<Trip> candidates = tripRepo.findActiveTripsForVehicleInWindow(
                vehicleId,
                List.of(TripStatus.OPEN, TripStatus.DEPARTED),
                newStart.minus(Duration.ofHours(3)),
                newStart.plus(Duration.ofHours(3))
        );
        for (Trip existing : candidates) {
            if (excludeTripId != null && existing.getId().equals(excludeTripId)) {
                continue;
            }
            Instant existingStart = existing.getDepartureTime();
            int existingDur = resolveRouteDurationMins(existing.getRoute());
            Instant existingEnd = existingStart.plus(
                    Duration.ofMinutes((long) existingDur + TURNAROUND_BUFFER_MINS));

            if (newStart.isBefore(existingEnd) && existingStart.isBefore(newEnd)) {
                return existing;
            }
        }
        return null;
    }
}
