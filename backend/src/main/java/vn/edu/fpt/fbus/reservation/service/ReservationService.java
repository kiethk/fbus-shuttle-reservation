package vn.edu.fpt.fbus.reservation.service;

import vn.edu.fpt.fbus.reservation.dto.CancelReservationResponse;
import vn.edu.fpt.fbus.reservation.dto.MyReservationItem;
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
import vn.edu.fpt.fbus.trip.service.BackupTripService;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ReservationService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(VN_ZONE);
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm").withZone(VN_ZONE);
    private static final String CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final List<ReservationStatus> OCCUPIED_STATUSES =
            List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.BOARDED);
    private static final List<ReservationStatus> ACTIVE_STATUSES =
            List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED);
    private static final List<ReservationStatus> HISTORY_STATUSES =
            List.of(ReservationStatus.CANCELLED, ReservationStatus.NO_SHOW, ReservationStatus.EXPIRED);

    private final ReservationRepository reservationRepo;
    private final TripRepository tripRepo;
    private final UserRepository userRepo;
    private final MonthlyPassRepository passRepo;
    private final SystemConfigService configService;
    private final NotificationService notificationService;
    private final BackupTripService backupTripService;

    public ReservationService(
            ReservationRepository reservationRepo,
            TripRepository tripRepo,
            UserRepository userRepo,
            MonthlyPassRepository passRepo,
            SystemConfigService configService,
            NotificationService notificationService,
            BackupTripService backupTripService) {
        this.reservationRepo = reservationRepo;
        this.tripRepo = tripRepo;
        this.userRepo = userRepo;
        this.passRepo = passRepo;
        this.configService = configService;
        this.notificationService = notificationService;
        this.backupTripService = backupTripService;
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

        // 3. Check monthly/weekly pass or single-trip eligibility
        final Instant tripDeparture = trip.getDepartureTime();
        boolean hasValidPass = passRepo.findTopByUserIdOrderByValidUntilDesc(user.getId())
                .map(p -> !p.getValidUntil().isBefore(tripDeparture))
                .orElse(false);

        if (!hasValidPass) {
            int singleTripWindowHours = configService.getInt("single_trip_window_hours", 48);
            if (singleTripWindowHours > 0
                    && trip.getDepartureTime().isAfter(now.plus(Duration.ofHours(singleTripWindowHours)))) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "Chuyến này đang mở ưu tiên cho Thẻ tuần/tháng. Vé lượt mở đặt trong vòng "
                                + singleTripWindowHours + " giờ trước giờ chạy");
            }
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
        reservation.setBookingType(hasValidPass ? "PASS" : "SINGLE_TRIP");

        Integer waitlistPosition = null;
        if (occupiedCount < trip.getCapacity()) {
            if (hasValidPass) {
                reservation.setStatus(ReservationStatus.CONFIRMED);
            } else {
                int singleTripPrice = configService.getInt("single_trip_price", 7000);
                if (user.getWalletBalance() >= singleTripPrice) {
                    user.setWalletBalance(user.getWalletBalance() - singleTripPrice);
                    userRepo.save(user);
                    reservation.setStatus(ReservationStatus.CONFIRMED);
                    reservation.setPaidAmount(singleTripPrice);
                } else {
                    int pendingMins = configService.getInt("pending_payment_mins", 10);
                    reservation.setStatus(ReservationStatus.PENDING_PAYMENT);
                    reservation.setPaymentExpiresAt(now.plus(Duration.ofMinutes(pendingMins)));
                }
            }
            reservationRepo.save(reservation);
        } else {
            int nextSeq = trip.getWaitlistSeqCounter() + 1;
            trip.setWaitlistSeqCounter(nextSeq);
            tripRepo.save(trip);

            reservation.setStatus(ReservationStatus.WAITLISTED);
            reservation.setWaitlistSeq(nextSeq);
            reservationRepo.save(reservation);
            waitlistPosition = (int) reservationRepo.countWaitlistPosition(tripId, nextSeq);

            Trip backup = backupTripService.triggerAutoBackupIfNeeded(tripId);
            if (backup != null) {
                Reservation refreshed = reservationRepo.findById(reservation.getId()).orElse(reservation);
                reservation = refreshed;
                trip = refreshed.getTrip();
                waitlistPosition = null;
            }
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
                && reservation.getStatus() != ReservationStatus.WAITLISTED
                && reservation.getStatus() != ReservationStatus.PENDING_PAYMENT) {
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
        boolean heldSeat = wasConfirmed || reservation.getStatus() == ReservationStatus.PENDING_PAYMENT;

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
                notificationService.createAndSendEmail(
                        user, trip, "STRIKE_LOCKED",
                        "Tài khoản bị khóa đặt chỗ " + lockDays + " ngày",
                        "Bạn đã tích lũy đủ " + maxStrikes + " Strike do hủy muộn/vắng mặt."
                );
            } else {
                user.setStrikeCount(nextStrikes);
            }
            userRepo.save(user);
        } else if (wasConfirmed && reservation.getPaidAmount() > 0) {
            // Refund single-trip payment into internal F-BUS Wallet on valid cancel
            user.setWalletBalance(user.getWalletBalance() + reservation.getPaidAmount());
            userRepo.save(user);
            notificationService.createInApp(
                    user, trip, "WALLET_REFUND",
                    "Hoàn tiền vào Ví F-BUS",
                    "Bạn được hoàn " + reservation.getPaidAmount() + "đ vào Ví F-BUS từ vé " + reservation.getTicketCode() + "."
            );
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

        if (heldSeat && !inBoardingWindow) {
            var nextWaitlistOpt = reservationRepo.findFirstByTripIdAndStatusOrderByWaitlistSeqAsc(
                    trip.getId(), ReservationStatus.WAITLISTED);
            if (nextWaitlistOpt.isPresent()) {
                Reservation promoted = nextWaitlistOpt.get();
                promoteWaitlistedReservation(promoted, trip, now);
                promotedCode = promoted.getTicketCode();
            }
        }

        return new CancelReservationResponse(
                strikeApplied ? "Đã hủy vé (tính +1 Strike do hủy muộn)" : "Đã hủy vé thành công",
                ReservationStatus.CANCELLED.name(),
                strikeApplied,
                promotedCode
        );
    }

    @Transactional(readOnly = true)
    public List<MyReservationItem> getMyReservations(User authUser, String tab) {
        boolean isHistory = "history".equalsIgnoreCase(tab);
        List<ReservationStatus> statuses = isHistory ? HISTORY_STATUSES : ACTIVE_STATUSES;
        List<Reservation> list = reservationRepo.findMyReservations(authUser.getId(), statuses);

        Map<UUID, Integer> positionMap = new HashMap<>();
        if (!isHistory) {
            for (Object[] row : reservationRepo.findDynamicWaitlistPositions(authUser.getId())) {
                UUID resId = (UUID) row[0];
                int pos = ((Number) row[1]).intValue();
                positionMap.put(resId, pos);
            }
        }

        int cutoffCancelMins = configService.getInt("cutoff_cancel_mins", 30);
        return list.stream().map(r -> {
            Trip trip = r.getTrip();
            boolean canCancel = (r.getStatus() == ReservationStatus.CONFIRMED
                    || r.getStatus() == ReservationStatus.WAITLISTED
                    || r.getStatus() == ReservationStatus.PENDING_PAYMENT)
                    && trip.getStatus() == TripStatus.OPEN;
            Instant cancelDeadline = trip.getDepartureTime().minus(Duration.ofMinutes(cutoffCancelMins));
            TripBrief tripBrief = new TripBrief(
                    trip.getId(),
                    trip.getDepartureTime(),
                    trip.getOrigin().getName(),
                    trip.getDestination().getName()
            );
            Integer waitlistPos = r.getStatus() == ReservationStatus.WAITLISTED
                    ? positionMap.get(r.getId())
                    : null;
            return new MyReservationItem(
                    r.getId(),
                    r.getTicketCode(),
                    r.getStatus().name(),
                    waitlistPos,
                    tripBrief,
                    r.getTicketCode(),
                    canCancel,
                    cancelDeadline,
                    r.getEntryType().name(),
                    r.getBookingType(),
                    r.getPaidAmount(),
                    r.getPaymentExpiresAt()
            );
        }).toList();
    }

    public void promoteWaitlistedReservation(Reservation promoted, Trip trip, Instant now) {
        if ("PASS".equalsIgnoreCase(promoted.getBookingType())) {
            promoted.setStatus(ReservationStatus.CONFIRMED);
            reservationRepo.save(promoted);
            notificationService.createAndSendEmail(
                    promoted.getUser(), trip, "PROMOTED",
                    "Bạn đã được đôn lên Có chỗ!",
                    "Vé " + promoted.getTicketCode() + " chuyến " + TIME_FMT.format(trip.getDepartureTime())
                            + " đã được xác nhận chỗ ngồi."
            );
            return;
        }

        User promotedUser = userRepo.findByIdForUpdate(promoted.getUser().getId()).orElse(promoted.getUser());
        int singleTripPrice = configService.getInt("single_trip_price", 7000);
        if (promotedUser.getWalletBalance() >= singleTripPrice) {
            promotedUser.setWalletBalance(promotedUser.getWalletBalance() - singleTripPrice);
            userRepo.save(promotedUser);
            promoted.setStatus(ReservationStatus.CONFIRMED);
            promoted.setPaidAmount(singleTripPrice);
            reservationRepo.save(promoted);
            notificationService.createAndSendEmail(
                    promotedUser, trip, "PROMOTED",
                    "Bạn đã được đôn lên Có chỗ!",
                    "Vé " + promoted.getTicketCode() + " chuyến " + TIME_FMT.format(trip.getDepartureTime())
                            + " đã được xác nhận chỗ ngồi (trừ " + singleTripPrice + "đ từ Ví F-BUS)."
            );
        } else {
            int pendingMins = configService.getInt("pending_payment_mins", 10);
            promoted.setStatus(ReservationStatus.PENDING_PAYMENT);
            promoted.setPaymentExpiresAt(now.plus(Duration.ofMinutes(pendingMins)));
            reservationRepo.save(promoted);
            notificationService.createAndSendEmail(
                    promotedUser, trip, "PROMOTED",
                    "Bạn đã được đôn lên Có chỗ — Vui lòng thanh toán!",
                    "Vé " + promoted.getTicketCode() + " chuyến " + TIME_FMT.format(trip.getDepartureTime())
                            + " đang giữ chỗ cho bạn trong " + pendingMins + " phút. Hãy vào Vé của tôi để thanh toán."
            );
        }
    }

    public String generateUniqueTicketCode() {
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
