package vn.edu.fpt.fbus;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import vn.edu.fpt.fbus.pass.entity.MonthlyPass;
import vn.edu.fpt.fbus.pass.repository.MonthlyPassRepository;
import vn.edu.fpt.fbus.reservation.dto.ReservationResponse;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.reservation.service.ReservationService;
import vn.edu.fpt.fbus.trip.entity.*;
import vn.edu.fpt.fbus.trip.enums.*;
import vn.edu.fpt.fbus.trip.repository.*;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;
import vn.edu.fpt.fbus.user.enums.UserRole;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
class ReservationConcurrencyTest {

    @Autowired private ReservationService reservationService;
    @Autowired private ReservationRepository reservationRepo;
    @Autowired private TripRepository tripRepo;
    @Autowired private LocationRepository locationRepo;
    @Autowired private UserRepository userRepo;
    @Autowired private MonthlyPassRepository passRepo;

    private final List<UUID> createdReservationIds = new ArrayList<>();
    private final List<UUID> createdPassIds = new ArrayList<>();
    private final List<UUID> createdUserIds = new ArrayList<>();
    private UUID createdTripId;
    private UUID createdOriginId;
    private UUID createdDestId;

    @AfterEach
    void cleanup() {
        reservationRepo.deleteAllById(createdReservationIds);
        if (createdTripId != null) tripRepo.deleteById(createdTripId);
        if (createdOriginId != null) locationRepo.deleteById(createdOriginId);
        if (createdDestId != null) locationRepo.deleteById(createdDestId);
        passRepo.deleteAllById(createdPassIds);
        userRepo.deleteAllById(createdUserIds);
    }

    @Test
    void concurrentLastSeatBooking_shouldConfirmExactlyOneAndWaitlistRest() throws Exception {
        String tag = UUID.randomUUID().toString().substring(0, 6);

        Location origin = new Location();
        origin.setName("Test Origin " + tag);
        origin.setKind(LocationKind.PICKUP_POINT);
        origin = locationRepo.save(origin);
        createdOriginId = origin.getId();

        Location dest = new Location();
        dest.setName("Test Campus " + tag);
        dest.setKind(LocationKind.CAMPUS);
        dest = locationRepo.save(dest);
        createdDestId = dest.getId();

        Trip trip = new Trip();
        trip.setOrigin(origin);
        trip.setDestination(dest);
        trip.setDepartureTime(Instant.now().plus(Duration.ofHours(5)));
        trip.setCapacity(1); // Only 1 seat available!
        trip.setStatus(TripStatus.OPEN);
        trip = tripRepo.save(trip);
        createdTripId = trip.getId();

        int threads = 5;
        List<User> students = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            User u = new User();
            u.setStudentId("CE" + (900000 + i) + tag.substring(0, 0));
            u.setStudentId("ZZ" + String.format("%06d", Math.abs((tag + i).hashCode()) % 900000 + 100000));
            u.setEmail("concurrent_" + tag + "_" + i + "@fpt.edu.vn");
            u.setFullName("Test Student " + i);
            u.setRole(UserRole.STUDENT);
            u.setEmailVerified(true);
            u.setActive(true);
            u = userRepo.save(u);
            createdUserIds.add(u.getId());
            students.add(u);

            MonthlyPass pass = new MonthlyPass();
            pass.setUser(u);
            pass.setValidFrom(Instant.now().minus(Duration.ofDays(1)));
            pass.setValidUntil(Instant.now().plus(Duration.ofDays(30)));
            pass = passRepo.save(pass);
            createdPassIds.add(pass.getId());
        }

        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<ReservationResponse>> futures = new ArrayList<>();

        UUID tripId = trip.getId();
        for (User student : students) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                start.await(5, TimeUnit.SECONDS);
                return reservationService.book(student, tripId);
            }));
        }

        ready.await(5, TimeUnit.SECONDS);
        start.countDown();

        int confirmed = 0;
        int waitlisted = 0;
        for (Future<ReservationResponse> f : futures) {
            ReservationResponse res = f.get(15, TimeUnit.SECONDS);
            createdReservationIds.add(res.id());
            if ("CONFIRMED".equals(res.status())) confirmed++;
            else if ("WAITLISTED".equals(res.status())) waitlisted++;
        }
        pool.shutdown();

        assertEquals(1, confirmed, "Phải có đúng 1 vé CONFIRMED cho ghế cuối");
        assertEquals(threads - 1, waitlisted, "Các request còn lại phải vào WAITLISTED");
    }
}
