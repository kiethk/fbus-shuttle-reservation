package vn.edu.fpt.fbus.trip.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.trip.dto.TripReservationCount;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.Route;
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
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TripSearchServiceTest {

    private static final ZoneId VIETNAM_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Mock private TripRepository tripRepository;
    @Mock private LocationRepository locationRepository;
    @Mock private ReservationRepository reservationRepository;

    private TripSearchService service;

    @BeforeEach
    void setUp() {
        service = new TripSearchService(tripRepository, locationRepository, reservationRepository);
    }

    @Test
    void searchUsesVietnamDayAndReturnsCorrectAvailabilityAndOwnTicket() {
        LocalDate date = LocalDate.now(VIETNAM_ZONE).plusDays(1);
        UUID originId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        User user = mock(User.class);
        Trip trip = mock(Trip.class);
        Location origin = mock(Location.class);
        Location destination = mock(Location.class);
        Reservation reservation = mock(Reservation.class);

        when(user.getId()).thenReturn(userId);
        when(locationRepository.existsByIdAndActiveTrue(originId)).thenReturn(true);
        when(tripRepository.findSearchTrips(
                eq(date.atStartOfDay(VIETNAM_ZONE).toInstant()),
                eq(date.plusDays(1).atStartOfDay(VIETNAM_ZONE).toInstant()),
                any(Instant.class),
                eq(originId),
                eq(TripStatus.OPEN))).thenReturn(List.of(trip));
        when(trip.getId()).thenReturn(tripId);
        when(trip.getOrigin()).thenReturn(origin);
        when(trip.getDestination()).thenReturn(destination);
        when(trip.getDepartureTime()).thenReturn(date.atTime(7, 0).atZone(VIETNAM_ZONE).toInstant());
        when(trip.getCapacity()).thenReturn(6);
        when(trip.getStatus()).thenReturn(TripStatus.OPEN);
        when(origin.getId()).thenReturn(originId);
        when(origin.getName()).thenReturn("KTX Khu A");
        when(origin.getAddressNote()).thenReturn("Cổng chính");
        when(origin.getMapsUrl()).thenReturn("https://maps.example.test");
        when(destination.getId()).thenReturn(UUID.randomUUID());
        when(destination.getName()).thenReturn("FPTU Campus");
        when(reservationRepository.findCountsByTripIds(
                List.of(tripId),
                List.of(ReservationStatus.CONFIRMED, ReservationStatus.BOARDED, ReservationStatus.WAITLISTED)))
                .thenReturn(List.of(
                        new TripReservationCount(tripId, ReservationStatus.CONFIRMED, 1L),
                        new TripReservationCount(tripId, ReservationStatus.BOARDED, 1L),
                        new TripReservationCount(tripId, ReservationStatus.WAITLISTED, 2L)));
        when(reservationRepository.findByUserIdAndTripIdInAndStatusIn(
                userId,
                List.of(tripId),
                List.of(ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED)))
                .thenReturn(List.of(reservation));
        when(reservation.getTrip()).thenReturn(trip);
        when(reservation.getId()).thenReturn(UUID.randomUUID());
        when(reservation.getStatus()).thenReturn(ReservationStatus.WAITLISTED);
        when(reservation.getWaitlistSeq()).thenReturn(3);
        when(reservation.getTicketCode()).thenReturn("FBUS-8421");
        when(reservationRepository.countWaitlistPosition(tripId, 3)).thenReturn(2L);

        var result = service.search(date.toString(), originId, user);

        assertEquals(1, result.trips().size());
        var found = result.trips().getFirst();
        assertEquals(2, found.confirmedCount());
        assertEquals(4, found.availableSeats());
        assertEquals(2, found.waitlistCount());
        assertEquals("+07:00", found.departureTime().getOffset().toString());
        assertEquals("WAITLISTED", found.myReservation().status());
        assertEquals("FBUS-8421", found.myReservation().ticketCode());
        assertEquals(2, found.myReservation().waitlistPosition());
        verify(reservationRepository).findByUserIdAndTripIdInAndStatusIn(
                userId,
                List.of(tripId),
                List.of(ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED));
    }

    @Test
    void searchRejectsMalformedAndPastDates() {
        User user = mock(User.class);

        ApiException malformed = assertThrows(ApiException.class, () -> service.search("tomorrow", null, user));
        ApiException past = assertThrows(ApiException.class, () -> service.search(
                LocalDate.now(VIETNAM_ZONE).minusDays(1).toString(), null, user));

        assertEquals(400, malformed.getStatus().value());
        assertEquals("Ngày không hợp lệ", malformed.getMessage());
        assertEquals(400, past.getStatus().value());
        verify(tripRepository, never()).findSearchTrips(any(), any(), any(), any(), any());
    }

    @Test
    void searchComputesPerStopScheduleTimesAndExposesIntermediateStops() {
        RouteStopRepository routeStopRepository = mock(RouteStopRepository.class);
        TripSearchService searchWithStops = new TripSearchService(
                tripRepository, locationRepository, reservationRepository, routeStopRepository);

        LocalDate today = LocalDate.now(VIETNAM_ZONE);
        UUID routeId = UUID.randomUUID();
        UUID tripId = UUID.randomUUID();
        UUID stop1Id = UUID.randomUUID();
        UUID stop2Id = UUID.randomUUID();
        UUID stop3Id = UUID.randomUUID();

        Route route = mock(Route.class);
        when(route.getId()).thenReturn(routeId);

        Location stop1Loc = mock(Location.class);
        when(stop1Loc.getId()).thenReturn(stop1Id);
        when(stop1Loc.getName()).thenReturn("KTX Khu A");
        when(stop1Loc.getAddressNote()).thenReturn("Cổng chính");
        when(stop1Loc.getMapsUrl()).thenReturn("https://maps.example.test/1");

        Location stop2Loc = mock(Location.class);
        when(stop2Loc.getId()).thenReturn(stop2Id);
        when(stop2Loc.getName()).thenReturn("Ga Metro Suối Tiên");

        Location stop3Loc = mock(Location.class);
        when(stop3Loc.getId()).thenReturn(stop3Id);
        when(stop3Loc.getName()).thenReturn("FPTU Campus");

        Instant departureAtStop1 = Instant.now().minus(Duration.ofMinutes(2));
        Trip trip = mock(Trip.class);
        when(trip.getId()).thenReturn(tripId);
        when(trip.getRoute()).thenReturn(route);
        when(trip.getOrigin()).thenReturn(stop1Loc);
        when(trip.getDestination()).thenReturn(stop3Loc);
        when(trip.getDepartureTime()).thenReturn(departureAtStop1);
        when(trip.getCapacity()).thenReturn(16);
        when(trip.getStatus()).thenReturn(TripStatus.OPEN);
        when(trip.getCurrentBoardingStopOrder()).thenReturn(2);

        RouteStop rs1 = new RouteStop();
        rs1.setRoute(route);
        rs1.setStopOrder(1);
        rs1.setLocation(stop1Loc);
        rs1.setEstimatedOffsetMins(0);

        RouteStop rs2 = new RouteStop();
        rs2.setRoute(route);
        rs2.setStopOrder(2);
        rs2.setLocation(stop2Loc);
        rs2.setEstimatedOffsetMins(8);

        RouteStop rs3 = new RouteStop();
        rs3.setRoute(route);
        rs3.setStopOrder(3);
        rs3.setLocation(stop3Loc);
        rs3.setEstimatedOffsetMins(16);

        User user = mock(User.class);
        when(user.getId()).thenReturn(UUID.randomUUID());
        when(locationRepository.existsByIdAndActiveTrue(stop2Id)).thenReturn(true);
        when(tripRepository.findSearchTrips(any(), any(), any(), eq(stop2Id), eq(TripStatus.OPEN)))
                .thenReturn(List.of(trip));
        when(routeStopRepository.findByRouteIdInOrderByStopOrderAsc(List.of(routeId)))
                .thenReturn(List.of(rs1, rs2, rs3));
        when(reservationRepository.findCountsByTripIds(any(), any())).thenReturn(List.of());
        when(reservationRepository.findByUserIdAndTripIdInAndStatusIn(any(), any(), any())).thenReturn(List.of());

        var res = searchWithStops.search(today.toString(), stop2Id, user);
        assertEquals(1, res.trips().size());
        var item = res.trips().getFirst();
        assertEquals("IN_TRANSIT", item.tripPhase());
        assertEquals(2, item.currentBoardingStopOrder());
        assertEquals(3, item.stops().size());
        assertEquals(8, item.stops().get(1).estimatedOffsetMins());
        assertEquals(
                departureAtStop1.plus(Duration.ofMinutes(8)).atZone(VIETNAM_ZONE).toOffsetDateTime(),
                item.stops().get(1).departureTime());
    }
}
