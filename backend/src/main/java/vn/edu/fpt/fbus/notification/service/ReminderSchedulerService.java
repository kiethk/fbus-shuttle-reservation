package vn.edu.fpt.fbus.notification.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.admin.service.SystemConfigService;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.notification.repository.NotificationRepository;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.reservation.service.ReservationService;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.TripRepository;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

@Service
public class ReminderSchedulerService {

    private static final Logger log = LoggerFactory.getLogger(ReminderSchedulerService.class);
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm dd/MM").withZone(VN_ZONE);

    private final TripRepository tripRepo;
    private final ReservationRepository reservationRepo;
    private final ReservationService reservationService;
    private final NotificationRepository notificationRepo;
    private final NotificationService notificationService;
    private final SystemConfigService configService;

    public ReminderSchedulerService(
            TripRepository tripRepo,
            ReservationRepository reservationRepo,
            ReservationService reservationService,
            NotificationRepository notificationRepo,
            NotificationService notificationService,
            SystemConfigService configService) {
        this.tripRepo = tripRepo;
        this.reservationRepo = reservationRepo;
        this.reservationService = reservationService;
        this.notificationRepo = notificationRepo;
        this.notificationService = notificationService;
        this.configService = configService;
    }

    @Scheduled(fixedRate = 60_000)
    @Transactional
    public void runPeriodicTasks() {
        Instant now = Instant.now();
        expirePendingPayments(now);
        sendScheduledReminders(now);
    }

    @Transactional
    public int triggerDemoReminders(UUID tripId, String type) {
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không ở trạng thái OPEN");
        }
        if (!"WAITLIST_WARN_60".equals(type) && !"REMINDER_30".equals(type)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Loại thông báo phải là WAITLIST_WARN_60 hoặc REMINDER_30");
        }
        return dispatchForTrip(trip, type, false);
    }

    private void sendScheduledReminders(Instant now) {
        int warnMins = configService.getInt("cutoff_warn_mins", 60);
        int reminderMins = configService.getInt("cutoff_cancel_mins", 30);

        List<Trip> warnTrips = tripRepo.findByStatusAndDepartureBetween(
                TripStatus.OPEN, now, now.plus(Duration.ofMinutes(warnMins)));
        for (Trip trip : warnTrips) {
            dispatchForTrip(trip, "WAITLIST_WARN_60", true);
        }

        List<Trip> reminderTrips = tripRepo.findByStatusAndDepartureBetween(
                TripStatus.OPEN, now, now.plus(Duration.ofMinutes(reminderMins)));
        for (Trip trip : reminderTrips) {
            dispatchForTrip(trip, "REMINDER_30", true);
        }
    }

    private int dispatchForTrip(Trip trip, String type, boolean deduplicate) {
        ReservationStatus targetStatus = "WAITLIST_WARN_60".equals(type)
                ? ReservationStatus.WAITLISTED
                : ReservationStatus.CONFIRMED;

        List<Reservation> targets = reservationRepo.findByTripIdAndStatusInWithUser(trip.getId(), List.of(targetStatus));
        int sent = 0;
        for (Reservation r : targets) {
            if (deduplicate && notificationRepo.existsByUserIdAndTripIdAndType(r.getUser().getId(), trip.getId(), type)) {
                continue;
            }
            String title = "WAITLIST_WARN_60".equals(type)
                    ? "Cảnh báo hàng chờ (T-60 phút)"
                    : "Nhắc giờ đón xe (T-30 phút)";
            String message = "WAITLIST_WARN_60".equals(type)
                    ? "Vé " + r.getTicketCode() + " chuyến " + TIME_FMT.format(trip.getDepartureTime())
                    + " hiện vẫn đang ở hàng chờ. Bạn có thể chủ động hủy để đổi chuyến khác hoặc ra bến chờ vớt."
                    : "Chuyến " + trip.getOrigin().getName() + " → " + trip.getDestination().getName()
                    + " khởi hành lúc " + TIME_FMT.format(trip.getDepartureTime())
                    + ". Vui lòng có mặt tại điểm đón trước giờ chạy (vé " + r.getTicketCode() + ").";

            notificationService.createAndSendEmail(r.getUser(), trip, type, title, message);
            sent++;
        }
        return sent;
    }

    private void expirePendingPayments(Instant now) {
        List<Reservation> expired = reservationRepo.findExpiredPendingPayments(ReservationStatus.PENDING_PAYMENT, now);
        if (expired.isEmpty()) {
            return;
        }
        int boardingOpenMins = configService.getInt("boarding_open_mins", 15);
        for (Reservation r : expired) {
            Reservation locked = reservationRepo.findByIdForUpdate(r.getId()).orElse(null);
            if (locked == null || locked.getStatus() != ReservationStatus.PENDING_PAYMENT) {
                continue;
            }
            locked.setStatus(ReservationStatus.CANCELLED);
            locked.setCancelledAt(now);
            reservationRepo.save(locked);

            Trip trip = tripRepo.findByIdForUpdate(locked.getTrip().getId()).orElse(null);
            if (trip != null && trip.getStatus() == TripStatus.OPEN) {
                boolean inBoardingWindow = trip.getBoardingOpenedAt() != null
                        || !now.isBefore(trip.getDepartureTime().minus(Duration.ofMinutes(boardingOpenMins)));
                if (!inBoardingWindow) {
                    reservationRepo.findFirstByTripIdAndStatusOrderByWaitlistSeqAsc(
                            trip.getId(), ReservationStatus.WAITLISTED)
                            .ifPresent(next -> reservationService.promoteWaitlistedReservation(next, trip, now));
                }
            }
            log.info("Đã hủy giữ chỗ quá hạn thanh toán: {}", locked.getTicketCode());
        }
    }
}
