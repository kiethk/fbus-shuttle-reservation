package vn.edu.fpt.fbus.trip.repository;

import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.enums.LocationKind;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LocationRepository extends JpaRepository<Location, UUID> {
    List<Location> findAllByActiveTrueOrderByNameAsc();
    List<Location> findAllByActiveTrueAndKindOrderByNameAsc(LocationKind kind);
    List<Location> findAllByOrderByNameAsc();
    boolean existsByIdAndActiveTrue(UUID id);
    boolean existsByNameIgnoreCase(String name);
    boolean existsByNameIgnoreCaseAndIdNot(String name, UUID id);
}
