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

    List<Reservation> findByTripIdAndStatusIn(UUID tripId, Collection<ReservationStatus> statuses);

    List<Reservation> findByTripIdInAndStatusIn(Collection<UUID> tripIds, Collection<ReservationStatus> statuses);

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

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM Reservation r WHERE r.id = :id")
    Optional<Reservation> findByIdForUpdate(@Param("id") UUID id);

    @Query("""
        SELECT r FROM Reservation r
        JOIN FETCH r.trip t
        JOIN FETCH t.origin
        JOIN FETCH t.destination
        WHERE r.user.id = :userId
          AND r.status IN :statuses
        ORDER BY t.departureTime DESC, r.createdAt DESC
        """)
    List<Reservation> findMyReservations(
            @Param("userId") UUID userId,
            @Param("statuses") Collection<ReservationStatus> statuses
    );

    @Query(value = """
        SELECT id, pos FROM (
            SELECT id, user_id, ROW_NUMBER() OVER (PARTITION BY trip_id ORDER BY waitlist_seq ASC) AS pos
            FROM reservations
            WHERE status = 'WAITLISTED'
        ) ranked
        WHERE user_id = :userId
        """, nativeQuery = true)
    List<Object[]> findDynamicWaitlistPositions(@Param("userId") UUID userId);

    @Query(value = """
        SELECT id, ROW_NUMBER() OVER (ORDER BY waitlist_seq ASC) AS pos
        FROM reservations
        WHERE trip_id = :tripId AND status = 'WAITLISTED'
        """, nativeQuery = true)
    List<Object[]> findDynamicWaitlistPositionsForTrip(@Param("tripId") UUID tripId);

    @Query("""
        SELECT r FROM Reservation r
        LEFT JOIN FETCH r.user u
        WHERE r.trip.id = :tripId
        ORDER BY r.createdAt ASC
        """)
    List<Reservation> findAllByTripIdWithUser(@Param("tripId") UUID tripId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
        SELECT r FROM Reservation r
        JOIN FETCH r.user u
        WHERE r.trip.id = :tripId
          AND r.status = :status
        ORDER BY r.waitlistSeq ASC
        """)
    List<Reservation> findByTripIdAndStatusOrderByWaitlistSeqAscForUpdate(
            @Param("tripId") UUID tripId,
            @Param("status") ReservationStatus status
    );

    @Query("""
        SELECT r FROM Reservation r
        JOIN FETCH r.trip t
        LEFT JOIN FETCH r.user u
        WHERE UPPER(r.ticketCode) = UPPER(:ticketCode)
        """)
    Optional<Reservation> findByTicketCodeWithTripAndUser(@Param("ticketCode") String ticketCode);

    @Query("""
        SELECT r FROM Reservation r
        JOIN FETCH r.trip t
        LEFT JOIN FETCH r.user u
        WHERE r.trip.id = :tripId
          AND (
              (u IS NOT NULL AND UPPER(u.studentId) = UPPER(:studentId))
              OR (r.guestStudentId IS NOT NULL AND UPPER(r.guestStudentId) = UPPER(:studentId))
          )
          AND r.status IN :statuses
        ORDER BY r.createdAt DESC
        """)
    List<Reservation> findByTripAndStudentIdAndStatusIn(
            @Param("tripId") UUID tripId,
            @Param("studentId") String studentId,
            @Param("statuses") Collection<ReservationStatus> statuses
    );

    @Query("""
        SELECT r FROM Reservation r
        JOIN FETCH r.trip t
        JOIN FETCH r.user u
        WHERE r.status = :status
          AND r.paymentExpiresAt IS NOT NULL
          AND r.paymentExpiresAt < :cutoff
        """)
    List<Reservation> findExpiredPendingPayments(
            @Param("status") ReservationStatus status,
            @Param("cutoff") Instant cutoff
    );

    @Query("""
        SELECT r FROM Reservation r
        JOIN FETCH r.user u
        WHERE r.trip.id = :tripId
          AND r.status IN :statuses
        """)
    List<Reservation> findByTripIdAndStatusInWithUser(
            @Param("tripId") UUID tripId,
            @Param("statuses") Collection<ReservationStatus> statuses
    );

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
