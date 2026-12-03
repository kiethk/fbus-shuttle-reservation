package vn.edu.fpt.fbus.trip.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.fpt.fbus.trip.entity.CoordinatorRoute;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface CoordinatorRouteRepository extends JpaRepository<CoordinatorRoute, CoordinatorRoute.PK> {
    List<CoordinatorRoute> findByCoordinatorId(UUID coordinatorId);
    List<CoordinatorRoute> findByCoordinatorIdIn(Collection<UUID> coordinatorIds);
    void deleteByCoordinatorId(UUID coordinatorId);
}
