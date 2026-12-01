package vn.edu.fpt.fbus.trip.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.trip.dto.TripReservationCount;
import vn.edu.fpt.fbus.trip.dto.TripSearchResponse;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.LocationRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.user.entity.User;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class TripSearchService {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final List<ReservationStatus> COUNTED_STATUSES =
            List.of(ReservationStatus.CONFIRMED, ReservationStatus.BOARDED, ReservationStatus.WAITLISTED);
    private static final List<ReservationStatus> ACTIVE_STATUSES =
            List.of(ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED);

    private final TripRepository tripRepository;
    private final LocationRepository locationRepository;
    private final ReservationRepository reservationRepository;

    public TripSearchService(
            TripRepository tripRepository,
            LocationRepository locationRepository,
            ReservationRepository reservationRepository) {
        this.tripRepository = tripRepository;
        this.locationRepository = locationRepository;
        this.reservationRepository = reservationRepository;
    }

    @Transactional(readOnly = true)
    public TripSearchResponse search(String dateValue, UUID originId, User user) {
        LocalDate date;
        try {
            date = LocalDate.parse(dateValue);
        } catch (DateTimeParseException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Ngày không hợp lệ");
        }

        LocalDate today = LocalDate.now(VIETNAM_ZONE);
        if (date.isBefore(today)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Ngày không hợp lệ");
        }

        UUID activeOriginId = originId != null && locationRepository.existsByIdAndActiveTrue(originId)
                ? originId
                : null;
        Instant start = date.atStartOfDay(VIETNAM_ZONE).toInstant();
        Instant end = date.plusDays(1).atStartOfDay(VIETNAM_ZONE).toInstant();
        Instant now = Instant.now();
        List<Trip> trips = tripRepository.findSearchTrips(start, end, now, activeOriginId, TripStatus.OPEN);
        if (trips.isEmpty()) {
            return new TripSearchResponse(List.of());
        }

        List<UUID> tripIds = trips.stream().map(Trip::getId).toList();
        Map<UUID, EnumMap<ReservationStatus, Long>> countsByTrip = new HashMap<>();
        for (TripReservationCount count : reservationRepository.findCountsByTripIds(tripIds, COUNTED_STATUSES)) {
            countsByTrip.computeIfAbsent(count.tripId(), ignored -> new EnumMap<>(ReservationStatus.class))
                    .put(count.status(), count.count());
        }

        Map<UUID, Reservation> myReservations = new HashMap<>();
        for (Reservation reservation : reservationRepository.findByUserIdAndTripIdInAndStatusIn(
                user.getId(), tripIds, ACTIVE_STATUSES)) {
            myReservations.put(reservation.getTrip().getId(), reservation);
        }

        List<TripSearchResponse.TripSearchItem> result = trips.stream()
                .map(trip -> toSearchItem(trip, countsByTrip.get(trip.getId()), myReservations.get(trip.getId())))
                .toList();
        return new TripSearchResponse(result);
    }

    private TripSearchResponse.TripSearchItem toSearchItem(
            Trip trip, EnumMap<ReservationStatus, Long> counts, Reservation myReservation) {
        long confirmed = count(counts, ReservationStatus.CONFIRMED) + count(counts, ReservationStatus.BOARDED);
        long waiting = count(counts, ReservationStatus.WAITLISTED);
        TripSearchResponse.MyReservation myReservationDto = toMyReservation(myReservation);

        return new TripSearchResponse.TripSearchItem(
                trip.getId(),
                new TripSearchResponse.OriginLocation(
                        trip.getOrigin().getId(),
                        trip.getOrigin().getName(),
                        trip.getOrigin().getAddressNote(),
                        trip.getOrigin().getMapsUrl()),
                new TripSearchResponse.DestinationLocation(
                        trip.getDestination().getId(), trip.getDestination().getName()),
                trip.getDepartureTime().atZone(VIETNAM_ZONE).toOffsetDateTime(),
                trip.getCapacity(),
                confirmed,
                (int) Math.max(0L, (long) trip.getCapacity() - confirmed),
                waiting,
                trip.getStatus().name(),
                myReservationDto);
    }

    private TripSearchResponse.MyReservation toMyReservation(Reservation reservation) {
        if (reservation == null) {
            return null;
        }
        Integer waitlistPosition = null;
        if (reservation.getStatus() == ReservationStatus.WAITLISTED) {
            Integer waitlistSeq = reservation.getWaitlistSeq();
            if (waitlistSeq == null) {
                throw new IllegalStateException("Vé WAITLISTED không có waitlist_seq");
            }
            waitlistPosition = Math.toIntExact(reservationRepository.countWaitlistPosition(
                    reservation.getTrip().getId(), waitlistSeq));
        }
        return new TripSearchResponse.MyReservation(
                reservation.getId(),
                reservation.getStatus().name(),
                reservation.getTicketCode(),
                waitlistPosition);
    }

    private long count(EnumMap<ReservationStatus, Long> counts, ReservationStatus status) {
        return counts == null ? 0 : counts.getOrDefault(status, 0L);
    }
}
