package vn.edu.fpt.fbus.trip.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.fpt.fbus.trip.entity.CoordinatorVehicle;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface CoordinatorVehicleRepository extends JpaRepository<CoordinatorVehicle, CoordinatorVehicle.PK> {
    List<CoordinatorVehicle> findByCoordinatorId(UUID coordinatorId);
    List<CoordinatorVehicle> findByCoordinatorIdIn(Collection<UUID> coordinatorIds);
    void deleteByCoordinatorId(UUID coordinatorId);
}
