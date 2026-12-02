package vn.edu.fpt.fbus.trip.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import vn.edu.fpt.fbus.trip.entity.RouteStop;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface RouteStopRepository extends JpaRepository<RouteStop, UUID> {

    @Query("""
        SELECT rs FROM RouteStop rs
        JOIN FETCH rs.location
        WHERE rs.route.id = :routeId
        ORDER BY rs.stopOrder ASC
        """)
    List<RouteStop> findByRouteIdOrderByStopOrderAsc(@Param("routeId") UUID routeId);

    @Query("""
        SELECT rs FROM RouteStop rs
        JOIN FETCH rs.route
        JOIN FETCH rs.location
        WHERE rs.route.id IN :routeIds
        ORDER BY rs.route.id ASC, rs.stopOrder ASC
        """)
    List<RouteStop> findByRouteIdInOrderByStopOrderAsc(@Param("routeIds") Collection<UUID> routeIds);
}
