package vn.edu.fpt.fbus.reservation;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import vn.edu.fpt.fbus.pass.entity.MonthlyPass;
import vn.edu.fpt.fbus.pass.repository.MonthlyPassRepository;
import vn.edu.fpt.fbus.reservation.dto.CancelReservationResponse;
import vn.edu.fpt.fbus.reservation.dto.ReservationResponse;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.reservation.service.ReservationService;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.RouteRepository;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.enums.UserRole;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class SegmentReservationTest {

    @Autowired private ReservationService reservationService;
    @Autowired private ReservationRepository reservationRepo;
    @Autowired private TripRepository tripRepo;
    @Autowired private RouteRepository routeRepo;
    @Autowired private RouteStopRepository routeStopRepo;
    @Autowired private UserRepository userRepo;
    @Autowired private MonthlyPassRepository passRepo;
    @Autowired private org.springframework.jdbc.core.JdbcTemplate jdbcTemplate;

    private final List<UUID> createdReservationIds = new ArrayList<>();
    private final List<UUID> createdTripIds = new ArrayList<>();
    private final List<UUID> createdPassIds = new ArrayList<>();
    private final List<UUID> createdUserIds = new ArrayList<>();

    @AfterEach
    void cleanup() {
        for (UUID tripId : createdTripIds) {
            jdbcTemplate.update("DELETE FROM notifications WHERE trip_id = ?", tripId);
        }
        reservationRepo.deleteAllById(createdReservationIds);
        tripRepo.deleteAllById(createdTripIds);
        passRepo.deleteAllById(createdPassIds);
        userRepo.deleteAllById(createdUserIds);
    }

    @Test
    void segmentSeatReuseAndMultiPromotionAndTransferAllowance() {
        Route fb01 = routeRepo.findByCode("FB-01-IN").orElseThrow();
        List<RouteStop> stops = routeStopRepo.findByRouteIdOrderByStopOrderAsc(fb01.getId());
        assertEquals(4, stops.size());

        Trip trip = createTestTrip(fb01, stops, 1, Instant.now().plus(Duration.ofHours(4)));
        User s1 = createPassStudent("SEG1");
        User s2 = createPassStudent("SEG2");
        User s3 = createPassStudent("SEG3");
        User s4 = createPassStudent("SEG4");

        // s1 books [1, 2) -> CONFIRMED; s2 books [2, 4) -> CONFIRMED (reuses the same 1 seat!)
        ReservationResponse r1 = reservationService.book(s1, trip.getId(), 1, 2);
        createdReservationIds.add(r1.id());
        assertEquals("CONFIRMED", r1.status());

        ReservationResponse r2 = reservationService.book(s2, trip.getId(), 2, 4);
        createdReservationIds.add(r2.id());
        assertEquals("CONFIRMED", r2.status());

        // s3 books [1, 3) -> WAITLISTED (conflicts with both [1,2) and [2,4))
        ReservationResponse r3 = reservationService.book(s3, trip.getId(), 1, 3);
        createdReservationIds.add(r3.id());
        assertEquals("WAITLISTED", r3.status());

        // s4 books [1, 2) -> WAITLISTED (only needs [1,2))
        ReservationResponse r4 = reservationService.book(s4, trip.getId(), 1, 2);
        createdReservationIds.add(r4.id());
        assertEquals("WAITLISTED", r4.status());

        // s1 cancels [1, 2): s3 still blocked on [2,3), so s4 ([1,2)) MUST be promoted while s3 stays WAITLISTED!
        CancelReservationResponse cancelRes = reservationService.cancel(s1, r1.id());
        assertFalse(cancelRes.strikeApplied());
        assertEquals(r4.ticketCode(), cancelRes.promotedTicketCode());

        Reservation s3After = reservationRepo.findById(r3.id()).orElseThrow();
        Reservation s4After = reservationRepo.findById(r4.id()).orElseThrow();
        assertEquals(ReservationStatus.WAITLISTED, s3After.getStatus());
        assertEquals(ReservationStatus.CONFIRMED, s4After.getStatus());

        // Valid 2-leg F-BUS transfer within 60 mins: s2 finishes FB-01-IN at FPTU (+24m), then boards FB-04-OUT at FPTU (+39m -> 15m transfer gap)
        Route fb04Out = routeRepo.findByCode("FB-04-OUT").orElseThrow();
        List<RouteStop> outStops = routeStopRepo.findByRouteIdOrderByStopOrderAsc(fb04Out.getId());
        Trip leg2 = createTestTrip(fb04Out, outStops, 5, trip.getDepartureTime().plus(Duration.ofMinutes(39)));

        ReservationResponse transferRes = reservationService.book(s2, leg2.getId(), 1, 2);
        createdReservationIds.add(transferRes.id());
        assertEquals("CONFIRMED", transferRes.status());
    }

    private Trip createTestTrip(Route route, List<RouteStop> stops, int capacity, Instant departure) {
        Location origin = stops.getFirst().getLocation();
        Location dest = stops.getLast().getLocation();
        Trip t = new Trip();
        t.setOrigin(origin);
        t.setDestination(dest);
        t.setRoute(route);
        t.setVehicleCode("01");
        t.setDepartureTime(departure);
        t.setCapacity(capacity);
        t.setStatus(TripStatus.OPEN);
        t = tripRepo.save(t);
        createdTripIds.add(t.getId());
        return t;
    }

    private User createPassStudent(String prefix) {
        String tag = UUID.randomUUID().toString().substring(0, 6);
        User u = new User();
        u.setStudentId("SG" + String.format("%06d", Math.abs((prefix + tag).hashCode()) % 900000 + 100000));
        u.setEmail(prefix.toLowerCase() + "_" + tag + "@fpt.edu.vn");
        u.setFullName("Segment Test " + prefix);
        u.setRole(UserRole.STUDENT);
        u.setEmailVerified(true);
        u.setActive(true);
        u = userRepo.save(u);
        createdUserIds.add(u.getId());

        MonthlyPass pass = new MonthlyPass();
        pass.setUser(u);
        pass.setValidFrom(Instant.now().minus(Duration.ofDays(1)));
        pass.setValidUntil(Instant.now().plus(Duration.ofDays(30)));
        pass = passRepo.save(pass);
        createdPassIds.add(pass.getId());
        return u;
    }
}
