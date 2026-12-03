package vn.edu.fpt.fbus.reservation;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.pass.entity.MonthlyPass;
import vn.edu.fpt.fbus.pass.repository.MonthlyPassRepository;
import vn.edu.fpt.fbus.reservation.dto.DepartStopResponse;
import vn.edu.fpt.fbus.reservation.dto.ReservationResponse;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.reservation.service.BoardingService;
import vn.edu.fpt.fbus.reservation.service.ReservationService;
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
class PerStopBoardingTest {

    @Autowired private ReservationService reservationService;
    @Autowired private BoardingService boardingService;
    @Autowired private ReservationRepository reservationRepo;
    @Autowired private TripRepository tripRepo;
    @Autowired private RouteRepository routeRepo;
    @Autowired private RouteStopRepository routeStopRepo;
    @Autowired private UserRepository userRepo;
    @Autowired private MonthlyPassRepository passRepo;
    @Autowired private JdbcTemplate jdbcTemplate;

    private final List<UUID> createdReservationIds = new ArrayList<>();
    private final List<UUID> createdTripIds = new ArrayList<>();
    private final List<UUID> createdPassIds = new ArrayList<>();
    private final List<UUID> createdUserIds = new ArrayList<>();

    @AfterEach
    void cleanup() {
        for (UUID tripId : createdTripIds) {
            jdbcTemplate.update("DELETE FROM audit_logs WHERE entity_id = ?", tripId);
            jdbcTemplate.update("DELETE FROM notifications WHERE trip_id = ?", tripId);
        }
        reservationRepo.deleteAllById(createdReservationIds);
        tripRepo.deleteAllById(createdTripIds);
        passRepo.deleteAllById(createdPassIds);
        userRepo.deleteAllById(createdUserIds);
    }

    @Test
    void departStopOnlyPenalizesWhenTripCompletesAtFinalStop() {
        Route fb01 = routeRepo.findByCode("FB-01-IN").orElseThrow();
        List<RouteStop> stops = routeStopRepo.findByRouteIdOrderByStopOrderAsc(fb01.getId());

        Trip trip = new Trip();
        trip.setOrigin(stops.getFirst().getLocation());
        trip.setDestination(stops.getLast().getLocation());
        trip.setRoute(fb01);
        trip.setVehicleCode("01");
        trip.setDepartureTime(Instant.now().plus(Duration.ofMinutes(10)));
        trip.setCapacity(10);
        trip.setStatus(TripStatus.OPEN);
        trip = tripRepo.save(trip);
        createdTripIds.add(trip.getId());

        User coordinator = userRepo.findByEmailIgnoreCase("demo.coordinator01@fpt.edu.vn").orElseThrow();
        User stop1Student = createPassStudent("PS1");
        User stop2Student = createPassStudent("PS2");

        ReservationResponse r1 = reservationService.book(stop1Student, trip.getId(), 1, 4);
        createdReservationIds.add(r1.id());
        ReservationResponse r2 = reservationService.book(stop2Student, trip.getId(), 2, 4);
        createdReservationIds.add(r2.id());

        // Depart Stop 1: both passengers stay CONFIRMED (0 NO_SHOW, 0 strikes) so stop1Student can still catch at stop 2
        DepartStopResponse step1 = boardingService.departStop(coordinator, trip.getId(), 1);
        assertEquals("OPEN", step1.tripStatus());
        assertEquals(0, step1.noShowCount());
        assertEquals(2, step1.nextStopOrder());

        Reservation r1After = reservationRepo.findById(r1.id()).orElseThrow();
        Reservation r2After = reservationRepo.findById(r2.id()).orElseThrow();
        assertEquals(ReservationStatus.CONFIRMED, r1After.getStatus());
        assertEquals(ReservationStatus.CONFIRMED, r2After.getStatus());
        assertEquals(0, userRepo.findById(stop1Student.getId()).orElseThrow().getStrikeCount());

        // stop1Student catches the bus at stop 2 -> boards cleanly (also block booking/cancelling past stop 1)
        User lateStudent = createPassStudent("PSLATE");
        UUID finalTripId = trip.getId();
        assertThrows(ApiException.class, () -> reservationService.book(lateStudent, finalTripId, 1, 4));
        assertThrows(ApiException.class, () -> reservationService.cancel(stop1Student, r1.id()));

        boardingService.scan(trip.getId(), stop1Student.getStudentId());
        assertEquals(ReservationStatus.BOARDED, reservationRepo.findById(r1.id()).orElseThrow().getStatus());

        // Depart final boarding stop (stop 3 of 4): trip transitions to DEPARTED and only remaining unboarded (stop2Student) gets NO_SHOW + strike
        DepartStopResponse finalStep = boardingService.departStop(coordinator, trip.getId(), 3);
        assertEquals("DEPARTED", finalStep.tripStatus());
        assertEquals(1, finalStep.noShowCount());
        assertEquals(ReservationStatus.NO_SHOW, reservationRepo.findById(r2.id()).orElseThrow().getStatus());
        assertEquals(1, userRepo.findById(stop2Student.getId()).orElseThrow().getStrikeCount());
        assertEquals(0, userRepo.findById(stop1Student.getId()).orElseThrow().getStrikeCount());

        // Completed boarded ticket must report COMPLETED in history
        var historyItems = reservationService.getMyReservations(stop1Student, "history");
        assertTrue(historyItems.stream().anyMatch(item ->
                item.id().equals(r1.id())
                        && "COMPLETED".equals(item.status())
                        && "COMPLETED".equals(item.tripInfo().tripPhase())));
    }

    private User createPassStudent(String prefix) {
        String tag = UUID.randomUUID().toString().substring(0, 6);
        User u = new User();
        u.setStudentId("PB" + String.format("%06d", Math.abs((prefix + tag).hashCode()) % 900000 + 100000));
        u.setEmail(prefix.toLowerCase() + "_" + tag + "@fpt.edu.vn");
        u.setFullName("PerStop Test " + prefix);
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
