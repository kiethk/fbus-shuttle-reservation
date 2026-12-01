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
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.LocationRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.user.entity.User;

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
}
