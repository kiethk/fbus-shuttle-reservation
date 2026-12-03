package vn.edu.fpt.fbus.trip.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.trip.dto.TripReservationCount;
import vn.edu.fpt.fbus.trip.dto.TripSearchResponse;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.LocationRepository;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.user.entity.User;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

@Service
public class TripSearchService {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final List<ReservationStatus> COUNTED_STATUSES =
            List.of(ReservationStatus.CONFIRMED, ReservationStatus.BOARDED, ReservationStatus.WAITLISTED);
    private static final List<ReservationStatus> ACTIVE_STATUSES =
            List.of(ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED);

    private static final long LATE_STOP_QUERY_GRACE_MINUTES = 60L;

    private final TripRepository tripRepository;
    private final LocationRepository locationRepository;
    private final ReservationRepository reservationRepository;
    private final RouteStopRepository routeStopRepository;

    public TripSearchService(
            TripRepository tripRepository,
            LocationRepository locationRepository,
            ReservationRepository reservationRepository) {
        this(tripRepository, locationRepository, reservationRepository, null);
    }

    @Autowired
    public TripSearchService(
            TripRepository tripRepository,
            LocationRepository locationRepository,
            ReservationRepository reservationRepository,
            RouteStopRepository routeStopRepository) {
        this.tripRepository = tripRepository;
        this.locationRepository = locationRepository;
        this.reservationRepository = reservationRepository;
        this.routeStopRepository = routeStopRepository;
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
        Instant queryCutoff = now.minus(Duration.ofMinutes(LATE_STOP_QUERY_GRACE_MINUTES));
        List<Trip> rawTrips = tripRepository.findSearchTrips(start, end, queryCutoff, activeOriginId, TripStatus.OPEN);
        if (rawTrips.isEmpty()) {
            return new TripSearchResponse(List.of());
        }

        Map<UUID, List<RouteStop>> stopsByRouteId = loadStopsByRouteId(rawTrips);
        List<Trip> trips = rawTrips.stream()
                .filter(trip -> hasEligibleBoardingStop(trip, stopsByRouteId, activeOriginId, now))
                .toList();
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
                .map(trip -> toSearchItem(
                        trip,
                        countsByTrip.get(trip.getId()),
                        myReservations.get(trip.getId()),
                        stopsByRouteId,
                        now))
                .toList();
        return new TripSearchResponse(result);
    }

    private Map<UUID, List<RouteStop>> loadStopsByRouteId(List<Trip> trips) {
        if (routeStopRepository == null) {
            return Map.of();
        }
        List<UUID> routeIds = trips.stream()
                .map(Trip::getRoute)
                .filter(Objects::nonNull)
                .map(r -> r.getId())
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (routeIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, List<RouteStop>> grouped = new HashMap<>();
        for (RouteStop stop : routeStopRepository.findByRouteIdInOrderByStopOrderAsc(routeIds)) {
            grouped.computeIfAbsent(stop.getRoute().getId(), ignored -> new java.util.ArrayList<>()).add(stop);
        }
        return grouped;
    }

    private boolean hasEligibleBoardingStop(
            Trip trip,
            Map<UUID, List<RouteStop>> stopsByRouteId,
            UUID activeOriginId,
            Instant now) {
        List<RouteStop> routeStops = trip.getRoute() != null && trip.getRoute().getId() != null
                ? stopsByRouteId.getOrDefault(trip.getRoute().getId(), List.of())
                : List.of();
        int currentStop = Math.max(1, trip.getCurrentBoardingStopOrder());
        if (routeStops.isEmpty()) {
            return trip.getDepartureTime().isAfter(now) && currentStop <= 1;
        }
        int lastStopOrder = routeStops.getLast().getStopOrder();
        return routeStops.stream().anyMatch(rs -> {
            if (rs.getStopOrder() >= lastStopOrder || rs.getStopOrder() < currentStop) {
                return false;
            }
            if (activeOriginId != null && (rs.getLocation() == null || !activeOriginId.equals(rs.getLocation().getId()))) {
                return false;
            }
            Instant stopTime = trip.getDepartureTime().plus(Duration.ofMinutes(Math.max(0, rs.getEstimatedOffsetMins())));
            return stopTime.isAfter(now);
        });
    }

    private TripSearchResponse.TripSearchItem toSearchItem(
            Trip trip,
            EnumMap<ReservationStatus, Long> counts,
            Reservation myReservation,
            Map<UUID, List<RouteStop>> stopsByRouteId,
            Instant now) {
        long confirmed = count(counts, ReservationStatus.CONFIRMED) + count(counts, ReservationStatus.BOARDED);
        long waiting = count(counts, ReservationStatus.WAITLISTED);
        TripSearchResponse.MyReservation myReservationDto = toMyReservation(myReservation);

        List<RouteStop> routeStops = trip.getRoute() != null && trip.getRoute().getId() != null
                ? stopsByRouteId.getOrDefault(trip.getRoute().getId(), List.of())
                : List.of();
        List<TripSearchResponse.StopSchedule> stopSchedules = routeStops.stream()
                .map(rs -> {
                    int offset = Math.max(0, rs.getEstimatedOffsetMins());
                    return new TripSearchResponse.StopSchedule(
                            rs.getStopOrder(),
                            rs.getLocation() != null ? rs.getLocation().getId() : null,
                            rs.getLocation() != null ? rs.getLocation().getName() : "",
                            offset,
                            trip.getDepartureTime().plus(Duration.ofMinutes(offset))
                                    .atZone(VIETNAM_ZONE)
                                    .toOffsetDateTime()
                    );
                })
                .toList();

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
                myReservationDto,
                Trip.resolvePhase(trip, now),
                Math.max(1, trip.getCurrentBoardingStopOrder()),
                stopSchedules);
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
