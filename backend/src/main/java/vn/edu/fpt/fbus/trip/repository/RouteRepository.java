package vn.edu.fpt.fbus.trip.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.enums.RouteMode;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RouteRepository extends JpaRepository<Route, UUID> {
    List<Route> findAllByActiveTrueOrderByCodeAsc();
    List<Route> findAllByActiveTrueAndModeOrderByCodeAsc(RouteMode mode);
    Optional<Route> findByCode(String code);
}
