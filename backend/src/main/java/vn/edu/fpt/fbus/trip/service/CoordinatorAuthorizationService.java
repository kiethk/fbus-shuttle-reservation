package vn.edu.fpt.fbus.trip.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.trip.entity.CoordinatorRoute;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.repository.CoordinatorRouteRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.enums.UserRole;

import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class CoordinatorAuthorizationService {

    private final CoordinatorRouteRepository coordinatorRouteRepo;
    private final TripRepository tripRepo;

    public CoordinatorAuthorizationService(
            CoordinatorRouteRepository coordinatorRouteRepo,
            TripRepository tripRepo) {
        this.coordinatorRouteRepo = coordinatorRouteRepo;
        this.tripRepo = tripRepo;
    }

    public Set<UUID> getAssignedRouteIds(User user) {
        if (user == null) return Set.of();
        return coordinatorRouteRepo.findByCoordinatorId(user.getId())
                .stream()
                .map(CoordinatorRoute::getRouteId)
                .collect(Collectors.toSet());
    }

    public void assertCanManageRoute(User user, UUID routeId) {
        if (user == null || user.getRole() != UserRole.COORDINATOR) {
            return;
        }
        Set<UUID> assigned = getAssignedRouteIds(user);
        if (routeId == null || !assigned.contains(routeId)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Bạn không được phân công phụ trách tuyến này"
            );
        }
    }

    public void assertCanManageTrip(User user, Trip trip) {
        if (user == null || user.getRole() != UserRole.COORDINATOR) {
            return;
        }
        UUID routeId = trip.getRoute() != null ? trip.getRoute().getId() : null;
        assertCanManageRoute(user, routeId);
    }

    public void assertCanManageTripId(User user, UUID tripId) {
        if (user == null || user.getRole() != UserRole.COORDINATOR) {
            return;
        }
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        assertCanManageTrip(user, trip);
    }
}
