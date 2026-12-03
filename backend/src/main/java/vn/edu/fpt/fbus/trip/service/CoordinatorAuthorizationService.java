package vn.edu.fpt.fbus.trip.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.trip.entity.CoordinatorVehicle;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.repository.CoordinatorVehicleRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.enums.UserRole;

import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class CoordinatorAuthorizationService {

    private final CoordinatorVehicleRepository coordinatorVehicleRepo;
    private final TripRepository tripRepo;

    public CoordinatorAuthorizationService(
            CoordinatorVehicleRepository coordinatorVehicleRepo,
            TripRepository tripRepo) {
        this.coordinatorVehicleRepo = coordinatorVehicleRepo;
        this.tripRepo = tripRepo;
    }

    public Set<UUID> getAssignedVehicleIds(User user) {
        if (user == null) return Set.of();
        return coordinatorVehicleRepo.findByCoordinatorId(user.getId())
                .stream()
                .map(CoordinatorVehicle::getVehicleId)
                .collect(Collectors.toSet());
    }

    public void assertCanManageVehicle(User user, UUID vehicleId) {
        if (user == null || user.getRole() != UserRole.COORDINATOR) {
            return;
        }
        Set<UUID> assigned = getAssignedVehicleIds(user);
        if (vehicleId == null || !assigned.contains(vehicleId)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "Bạn không được phân công phụ trách xe này"
            );
        }
    }

    public void assertCanManageTrip(User user, Trip trip) {
        if (user == null || user.getRole() != UserRole.COORDINATOR) {
            return;
        }
        UUID vehicleId = trip.getVehicle() != null ? trip.getVehicle().getId() : null;
        assertCanManageVehicle(user, vehicleId);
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
