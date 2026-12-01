package vn.edu.fpt.fbus.trip.repository;

import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.Trip;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LocationRepository extends JpaRepository<Location, UUID> {
    List<Location> findAllByActiveTrueOrderByNameAsc();
    boolean existsByNameIgnoreCase(String name);
}
