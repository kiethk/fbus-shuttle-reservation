package vn.edu.fpt.fbus.reservation.service;

import vn.edu.fpt.fbus.reservation.dto.CancelReservationResponse;
import vn.edu.fpt.fbus.reservation.dto.ReservationResponse;
import vn.edu.fpt.fbus.reservation.dto.TripBrief;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.enums.EntryType;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.admin.service.SystemConfigService;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.notification.service.NotificationService;
import vn.edu.fpt.fbus.pass.entity.MonthlyPass;
import vn.edu.fpt.fbus.pass.repository.MonthlyPassRepository;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

@Service
public class ReservationService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(VN_ZONE);
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm").withZone(VN_ZONE);
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final List<ReservationStatus> OCCUPIED_STATUSES =
            List.of(ReservationStatus.CONFIRMED, ReservationStatus.BOARDED);
    private static final List<ReservationStatus> ACTIVE_STATUSES =
            List.of(ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED);

    private final ReservationRepository reservationRepo;
    private final TripRepository tripRepo;
    private final UserRepository userRepo;
    private final MonthlyPassRepository passRepo;
    private final SystemConfigService configService;
    private final NotificationService notificationService;

    public ReservationService(
            ReservationRepository reservationRepo,
            TripRepository tripRepo,
            UserRepository userRepo,
            MonthlyPassRepository passRepo,
            SystemConfigService configService,
            NotificationService notificationService) {
        this.reservationRepo = reservationRepo;
        this.tripRepo = tripRepo;
        this.userRepo = userRepo;
        this.passRepo = passRepo;
        this.configService = configService;
        this.notificationService = notificationService;
    }

    @Transactional
    public ReservationResponse book(User authUser, UUID tripId) {
        Instant now = Instant.now();

        // 1. Lock user row to prevent concurrent strike/overlap race
        User user = userRepo.findByIdForUpdate(authUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tài khoản không tồn tại"));

        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Tài khoản bị khóa đặt chỗ đến " + DATE_FMT.format(user.getLockedUntil()));
        }

        // 2. Lock trip row (SELECT ... FOR UPDATE)
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));

        if (trip.getStatus() != TripStatus.OPEN || !trip.getDepartureTime().isAfter(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không khả dụng");
        }

        // 3. Check monthly pass covers trip departure time
        MonthlyPass pass = passRepo.findTopByUserIdOrderByValidUntilDesc(user.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Bạn cần mua Thẻ tháng trước khi đặt chỗ"));
        if (pass.getValidUntil().isBefore(trip.getDepartureTime())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Thẻ tháng hết hạn trước ngày khởi hành");
        }

        // 4. Prevent duplicate active booking on same trip
        if (reservationRepo.existsByTripIdAndUserIdAndStatusIn(tripId, user.getId(), ACTIVE_STATUSES)) {
            throw new ApiException(HttpStatus.CONFLICT, "Bạn đã có vé trên chuyến này");
        }

        // 5. Max cancel limit per trip
        int maxCancels = configService.getInt("max_cancel_per_trip", 2);
        long prevCancels = reservationRepo.countByTripIdAndUserIdAndStatus(tripId, user.getId(), ReservationStatus.CANCELLED);
        if (prevCancels >= maxCancels) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Bạn đã hết lượt đặt lại chuyến này");
        }

        // 6. Overlap check (< 60 mins) on same VN day
        int overlapMins = configService.getInt("overlap_window_mins", 60);
        Instant windowStart = trip.getDepartureTime().minus(Duration.ofMinutes(overlapMins - 1L));
        Instant windowEnd = trip.getDepartureTime().plus(Duration.ofMinutes(overlapMins - 1L));
        List<Reservation> overlapping = reservationRepo.findUserReservationsInWindow(
                user.getId(), ACTIVE_STATUSES, windowStart, windowEnd);
        if (!overlapping.isEmpty()) {
            Instant otherDep = overlapping.getFirst().getTrip().getDepartureTime();
            throw new ApiException(HttpStatus.CONFLICT,
                    "Bạn đã có vé chuyến " + TIME_FMT.format(otherDep) + ", lệch dưới " + overlapMins + " phút");
        }

        // 7. Generate unique ticket code
        String ticketCode = generateUniqueTicketCode();

        // 8. Allocate seat or FIFO waitlist
        long occupiedCount = reservationRepo.countByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
        Reservation reservation = new Reservation();
        reservation.setTrip(trip);
        reservation.setUser(user);
        reservation.setTicketCode(ticketCode);
        reservation.setEntryType(EntryType.BOOKED);

        Integer waitlistPosition = null;
        if (occupiedCount < trip.getCapacity()) {
            reservation.setStatus(ReservationStatus.CONFIRMED);
            reservationRepo.save(reservation);
        } else {
            int nextSeq = trip.getWaitlistSeqCounter() + 1;
            trip.setWaitlistSeqCounter(nextSeq);
            tripRepo.save(trip);

            reservation.setStatus(ReservationStatus.WAITLISTED);
            reservation.setWaitlistSeq(nextSeq);
            reservationRepo.save(reservation);
            waitlistPosition = (int) reservationRepo.countWaitlistPosition(tripId, nextSeq);
        }

        TripBrief tripBrief = new TripBrief(
                trip.getId(),
                trip.getDepartureTime(),
                trip.getOrigin().getName(),
                trip.getDestination().getName()
        );
        return new ReservationResponse(
                reservation.getId(),
                ticketCode,
                reservation.getStatus().name(),
                waitlistPosition,
                tripBrief,
                ticketCode
        );
    }

    @Transactional
    public CancelReservationResponse cancel(User authUser, UUID reservationId) {
        Instant now = Instant.now();

        // 1. Lock reservation row to prevent double-cancel / double-promote
        Reservation reservation = reservationRepo.findByIdAndUserIdForUpdate(reservationId, authUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy vé"));

        if (reservation.getStatus() != ReservationStatus.CONFIRMED
                && reservation.getStatus() != ReservationStatus.WAITLISTED) {
            throw new ApiException(HttpStatus.CONFLICT, "Vé không ở trạng thái có thể hủy");
        }

        // 2. Lock trip & user rows
        Trip trip = tripRepo.findByIdForUpdate(reservation.getTrip().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến đã đóng hoặc bị hủy");
        }
        User user = userRepo.findByIdForUpdate(authUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản"));

        boolean wasConfirmed = reservation.getStatus() == ReservationStatus.CONFIRMED;

        // 3. Strike check if cancelling CONFIRMED after T - cutoff_cancel_mins
        boolean strikeApplied = false;
        int cutoffCancelMins = configService.getInt("cutoff_cancel_mins", 30);
        if (wasConfirmed && now.isAfter(trip.getDepartureTime().minus(Duration.ofMinutes(cutoffCancelMins)))) {
            strikeApplied = true;
            int nextStrikes = user.getStrikeCount() + 1;
            int maxStrikes = configService.getInt("max_strikes", 3);
            if (nextStrikes >= maxStrikes) {
                int lockDays = configService.getInt("lock_duration_days", 7);
                user.setStrikeCount(0);
                user.setLockedUntil(now.plus(Duration.ofDays(lockDays)));
                notificationService.createInApp(
                        user, trip, "STRIKE_LOCKED",
                        "Tài khoản bị khóa đặt chỗ " + lockDays + " ngày",
                        "Bạn đã tích lũy đủ " + maxStrikes + " Strike do hủy muộn/vắng mặt."
                );
            } else {
                user.setStrikeCount(nextStrikes);
            }
            userRepo.save(user);
        }

        // 4. Mark CANCELLED
        reservation.setStatus(ReservationStatus.CANCELLED);
        reservation.setCancelledAt(now);
        reservationRepo.save(reservation);

        // 5. Auto-promote #1 in FIFO waitlist ONLY before Boarding window
        String promotedCode = null;
        int boardingOpenMins = configService.getInt("boarding_open_mins", 15);
        boolean inBoardingWindow = trip.getBoardingOpenedAt() != null
                || !now.isBefore(trip.getDepartureTime().minus(Duration.ofMinutes(boardingOpenMins)));

        if (wasConfirmed && !inBoardingWindow) {
            var nextWaitlistOpt = reservationRepo.findFirstByTripIdAndStatusOrderByWaitlistSeqAsc(
                    trip.getId(), ReservationStatus.WAITLISTED);
            if (nextWaitlistOpt.isPresent()) {
                Reservation promoted = nextWaitlistOpt.get();
                promoted.setStatus(ReservationStatus.CONFIRMED);
                reservationRepo.save(promoted);
                promotedCode = promoted.getTicketCode();

                notificationService.createInApp(
                        promoted.getUser(), trip, "PROMOTED",
                        "Bạn đã được đôn lên Có chỗ!",
                        "Vé " + promoted.getTicketCode() + " chuyến " + TIME_FMT.format(trip.getDepartureTime())
                                + " đã được xác nhận chỗ ngồi."
                );
            }
        }

        return new CancelReservationResponse(
                strikeApplied ? "Đã hủy vé (tính +1 Strike do hủy muộn)" : "Đã hủy vé thành công",
                ReservationStatus.CANCELLED.name(),
                strikeApplied,
                promotedCode
        );
    }

    private String generateUniqueTicketCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder sb = new StringBuilder("FBUS-");
            for (int i = 0; i < 4; i++) {
                sb.append(CODE_CHARS.charAt(RANDOM.nextInt(CODE_CHARS.length())));
            }
            String code = sb.toString();
            if (!reservationRepo.existsByTicketCode(code)) {
                return code;
            }
        }
        throw new IllegalStateException("Không thể sinh mã vé duy nhất");
    }
}
