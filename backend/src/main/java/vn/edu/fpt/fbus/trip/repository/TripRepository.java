package vn.edu.fpt.fbus.trip.repository;

import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.enums.TripStatus;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TripRepository extends JpaRepository<Trip, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM Trip t WHERE t.id = :id")
    Optional<Trip> findByIdForUpdate(@Param("id") UUID id);

    boolean existsByParentTripIdAndStatus(UUID parentTripId, TripStatus status);

    @Query("""
        SELECT t FROM Trip t
        JOIN FETCH t.origin
        JOIN FETCH t.destination
        WHERE t.status = :status
          AND t.departureTime > :after
          AND t.departureTime <= :before
        ORDER BY t.departureTime ASC
        """)
    List<Trip> findByStatusAndDepartureBetween(
            @Param("status") TripStatus status,
            @Param("after") Instant after,
            @Param("before") Instant before
    );

    @Query("""
        SELECT t FROM Trip t
        JOIN FETCH t.origin
        JOIN FETCH t.destination
        WHERE t.departureTime >= :start
          AND t.departureTime < :end
          AND (:originId IS NULL OR t.origin.id = :originId)
        ORDER BY t.departureTime ASC
        """)
    List<Trip> findByDepartureRangeAndOrigin(
            @Param("start") Instant start,
            @Param("end") Instant end,
            @Param("originId") UUID originId
    );

    @Query("""
            SELECT t FROM Trip t
            JOIN FETCH t.origin
            JOIN FETCH t.destination
            LEFT JOIN FETCH t.route
            LEFT JOIN FETCH t.vehicle
            WHERE t.departureTime >= :start
              AND t.departureTime < :end
              AND t.departureTime > :now
              AND t.status = :status
              AND (
                :originId IS NULL
                OR t.origin.id = :originId
                OR (
                  t.route IS NOT NULL AND EXISTS (
                    SELECT rs FROM RouteStop rs
                    WHERE rs.route = t.route
                      AND rs.location.id = :originId
                      AND rs.stopOrder < (SELECT MAX(rs2.stopOrder) FROM RouteStop rs2 WHERE rs2.route = t.route)
                  )
                )
              )
            ORDER BY t.departureTime ASC
            """)
    List<Trip> findSearchTrips(
            @Param("start") Instant start,
            @Param("end") Instant end,
            @Param("now") Instant now,
            @Param("originId") UUID originId,
            @Param("status") TripStatus status);

    @Query("""
            SELECT t FROM Trip t
            JOIN FETCH t.origin
            JOIN FETCH t.destination
            LEFT JOIN FETCH t.route
            LEFT JOIN FETCH t.vehicle
            WHERE t.departureTime >= :start
              AND t.departureTime < :end
              AND (:originId IS NULL OR t.origin.id = :originId)
            ORDER BY t.departureTime ASC
            """)
    List<Trip> findCoordinatorTripsByRange(
            @Param("start") Instant start,
            @Param("end") Instant end,
            @Param("originId") UUID originId);

    @Query("""
            SELECT t FROM Trip t
            JOIN FETCH t.origin
            JOIN FETCH t.destination
            LEFT JOIN FETCH t.route
            LEFT JOIN FETCH t.vehicle
            WHERE t.status = :status
              AND t.departureTime >= :windowStart
              AND t.departureTime <= :windowEnd
            ORDER BY t.departureTime ASC
            """)
    List<Trip> findOpenTripsInWindow(
            @Param("status") TripStatus status,
            @Param("windowStart") Instant windowStart,
            @Param("windowEnd") Instant windowEnd);

    @Query("""
            SELECT t FROM Trip t
            JOIN FETCH t.origin
            JOIN FETCH t.destination
            LEFT JOIN FETCH t.route
            LEFT JOIN FETCH t.vehicle
            WHERE t.status IN :statuses
              AND t.departureTime >= :windowStart
              AND t.departureTime <= :windowEnd
            ORDER BY t.departureTime ASC
            """)
    List<Trip> findTripsInWindowByStatuses(
            @Param("statuses") List<TripStatus> statuses,
            @Param("windowStart") Instant windowStart,
            @Param("windowEnd") Instant windowEnd);

    @Query("""
            SELECT t FROM Trip t
            JOIN FETCH t.origin
            JOIN FETCH t.destination
            LEFT JOIN FETCH t.route
            LEFT JOIN FETCH t.vehicle
            WHERE t.vehicle.id = :vehicleId
              AND t.status IN :statuses
              AND t.departureTime >= :windowStart
              AND t.departureTime <= :windowEnd
            ORDER BY t.departureTime ASC
            """)
    List<Trip> findActiveTripsForVehicleInWindow(
            @Param("vehicleId") UUID vehicleId,
            @Param("statuses") List<TripStatus> statuses,
            @Param("windowStart") Instant windowStart,
            @Param("windowEnd") Instant windowEnd);
}
