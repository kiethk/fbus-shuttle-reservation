package vn.edu.fpt.fbus.trip.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.admin.service.SystemConfigService;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.TripRepository;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

/**
 * Automatically closes stale OPEN trips whose departure time has passed by more than
 * boarding_close_after_mins (default 60 minutes) so morning trips never stay OPEN all day.
 */
@Component
public class TripAutoDepartScheduler {

    private static final Logger log = LoggerFactory.getLogger(TripAutoDepartScheduler.class);

    private final TripRepository tripRepo;
    private final ReservationRepository reservationRepo;
    private final SystemConfigService configService;

    public TripAutoDepartScheduler(
            TripRepository tripRepo,
            ReservationRepository reservationRepo,
            SystemConfigService configService) {
        this.tripRepo = tripRepo;
        this.reservationRepo = reservationRepo;
        this.configService = configService;
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 15_000)
    @Transactional
    public void autoDepartStaleTrips() {
        int closeAfterMins = configService.getInt("boarding_close_after_mins", 60);
        Instant cutoff = Instant.now().minus(Duration.ofMinutes(closeAfterMins));
        Instant farPast = cutoff.minus(Duration.ofDays(30));

        List<Trip> staleTrips = tripRepo.findByStatusAndDepartureBetween(TripStatus.OPEN, farPast, cutoff);
        if (staleTrips.isEmpty()) {
            return;
        }

        for (Trip trip : staleTrips) {
            List<Reservation> waiting = reservationRepo.findByTripIdAndStatusIn(
                    trip.getId(), List.of(ReservationStatus.WAITLISTED));
            for (Reservation r : waiting) {
                r.setStatus(ReservationStatus.EXPIRED);
                reservationRepo.save(r);
            }
            trip.setStatus(TripStatus.DEPARTED);
            tripRepo.save(trip);
        }

        log.info("Auto-departed {} stale OPEN trips older than {} minutes", staleTrips.size(), closeAfterMins);
    }
}
