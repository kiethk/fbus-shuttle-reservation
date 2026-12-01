package vn.edu.fpt.fbus.reservation.repository;

import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.trip.dto.TripReservationCount;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReservationRepository extends JpaRepository<Reservation, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Reservation r WHERE r.id = :id AND r.user.id = :userId")
    Optional<Reservation> findByIdAndUserIdForUpdate(@Param("id") UUID id, @Param("userId") UUID userId);

    long countByTripIdAndStatusIn(UUID tripId, Collection<ReservationStatus> statuses);

    long countByTripIdAndUserIdAndStatus(UUID tripId, UUID userId, ReservationStatus status);

    boolean existsByTripIdAndUserIdAndStatusIn(UUID tripId, UUID userId, Collection<ReservationStatus> statuses);

    boolean existsByTicketCode(String ticketCode);

    @Query("""
        SELECT r FROM Reservation r
        JOIN FETCH r.trip t
        WHERE r.user.id = :userId
          AND r.status IN :statuses
          AND t.departureTime >= :startTime
          AND t.departureTime <= :endTime
        """)
    List<Reservation> findUserReservationsInWindow(
            @Param("userId") UUID userId,
            @Param("statuses") Collection<ReservationStatus> statuses,
            @Param("startTime") Instant startTime,
            @Param("endTime") Instant endTime
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Reservation> findFirstByTripIdAndStatusOrderByWaitlistSeqAsc(UUID tripId, ReservationStatus status);

    @Query("""
        SELECT COUNT(r) FROM Reservation r
        WHERE r.trip.id = :tripId
          AND r.status = 'WAITLISTED'
          AND r.waitlistSeq <= :seq
        """)
    long countWaitlistPosition(@Param("tripId") UUID tripId, @Param("seq") int seq);

    @Query("""
        SELECT new vn.edu.fpt.fbus.trip.dto.TripReservationCount(r.trip.id, r.status, COUNT(r))
        FROM Reservation r
        WHERE r.trip.id IN :tripIds AND r.status IN :statuses
        GROUP BY r.trip.id, r.status
        """)
    List<TripReservationCount> findCountsByTripIds(
            @Param("tripIds") Collection<UUID> tripIds,
            @Param("statuses") Collection<ReservationStatus> statuses);

    List<Reservation> findByUserIdAndTripIdInAndStatusIn(
            UUID userId, Collection<UUID> tripIds, Collection<ReservationStatus> statuses);
}
