package vn.edu.fpt.fbus.reservation.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.admin.service.SystemConfigService;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.notification.service.NotificationService;
import vn.edu.fpt.fbus.pass.repository.MonthlyPassRepository;
import vn.edu.fpt.fbus.reservation.dto.CancelReservationResponse;
import vn.edu.fpt.fbus.reservation.dto.MyReservationItem;
import vn.edu.fpt.fbus.reservation.dto.ReservationResponse;
import vn.edu.fpt.fbus.reservation.dto.TripBrief;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.EntryType;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.trip.service.BackupTripService;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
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
    private static final double TRANSFER_WALK_RADIUS_KM = 0.5;
    private static final int MIN_TRANSFER_MINS = 5;
    private static final int MAX_TRANSFER_MINS = 45;
    private static final List<ReservationStatus> OCCUPIED_STATUSES =
            List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.BOARDED);
    private static final List<ReservationStatus> ACTIVE_STATUSES =
            List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED);
    private static final List<ReservationStatus> HISTORY_STATUSES =
            List.of(ReservationStatus.CANCELLED, ReservationStatus.NO_SHOW, ReservationStatus.EXPIRED);

    private final ReservationRepository reservationRepo;
    private final TripRepository tripRepo;
    private final RouteStopRepository routeStopRepo;
    private final UserRepository userRepo;
    private final MonthlyPassRepository passRepo;
    private final SystemConfigService configService;
    private final NotificationService notificationService;
    private final BackupTripService backupTripService;

    public ReservationService(
            ReservationRepository reservationRepo,
            TripRepository tripRepo,
            RouteStopRepository routeStopRepo,
            UserRepository userRepo,
            MonthlyPassRepository passRepo,
            SystemConfigService configService,
            NotificationService notificationService,
            BackupTripService backupTripService) {
        this.reservationRepo = reservationRepo;
        this.tripRepo = tripRepo;
        this.routeStopRepo = routeStopRepo;
        this.userRepo = userRepo;
        this.passRepo = passRepo;
        this.configService = configService;
        this.notificationService = notificationService;
        this.backupTripService = backupTripService;
    }

    @Transactional
    public ReservationResponse book(User authUser, UUID tripId) {
        return book(authUser, tripId, null, null, null);
    }

    @Transactional
    public ReservationResponse book(User authUser, UUID tripId, Integer boardingStopOrderReq, Integer alightingStopOrderReq) {
        return book(authUser, tripId, boardingStopOrderReq, alightingStopOrderReq, null);
    }

    @Transactional
    public ReservationResponse book(
            User authUser,
            UUID tripId,
            Integer boardingStopOrderReq,
            Integer alightingStopOrderReq,
            String paymentMethodReq) {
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

        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không khả dụng");
        }

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        int lastStopOrder = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();

        int boardingOrder = boardingStopOrderReq != null ? boardingStopOrderReq : 1;
        int alightingOrder = alightingStopOrderReq != null ? alightingStopOrderReq : lastStopOrder;
        if (boardingOrder < 1 || alightingOrder > lastStopOrder || boardingOrder >= alightingOrder) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chặng đón/trả không hợp lệ");
        }

        Location boardingLoc = resolveStopLocation(trip, stops, boardingOrder, true);
        Location alightingLoc = resolveStopLocation(trip, stops, alightingOrder, false);
        int boardingOffsetMins = resolveStopOffsetMins(stops, boardingOrder, 0);
        int alightingOffsetMins = resolveStopOffsetMins(stops, alightingOrder, Math.max(15, boardingOffsetMins + 15));
        Instant effectiveBoardingTime = trip.getDepartureTime().plus(Duration.ofMinutes(boardingOffsetMins));
        Instant effectiveAlightingTime = trip.getDepartureTime().plus(Duration.ofMinutes(alightingOffsetMins));

        if (!effectiveBoardingTime.isAfter(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không khả dụng");
        }

        // 3. Check monthly/weekly pass or single-trip eligibility
        boolean hasValidPass = passRepo.findTopByUserIdOrderByValidUntilDesc(user.getId())
                .map(p -> !p.getValidUntil().isBefore(effectiveBoardingTime))
                .orElse(false);

        if (!hasValidPass) {
            int singleTripWindowHours = configService.getInt("single_trip_window_hours", 48);
            if (singleTripWindowHours > 0
                    && effectiveBoardingTime.isAfter(now.plus(Duration.ofHours(singleTripWindowHours)))) {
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

        // 6. Segment-aware overlap check (< 60 mins), allowing valid 2-leg F-BUS transfers (5-45 mins at matching/nearby stop)
        int overlapMins = configService.getInt("overlap_window_mins", 60);
        Instant queryStart = trip.getDepartureTime().minus(Duration.ofMinutes(overlapMins + 60L));
        Instant queryEnd = trip.getDepartureTime().plus(Duration.ofMinutes(overlapMins + 60L));
        List<Reservation> nearby = reservationRepo.findUserReservationsInWindow(
                user.getId(), ACTIVE_STATUSES, queryStart, queryEnd);
        for (Reservation existing : nearby) {
            Trip otherTrip = existing.getTrip();
            List<RouteStop> otherStops = otherTrip.getRoute() != null
                    ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(otherTrip.getRoute().getId())
                    : List.of();
            Instant otherBoardAt = otherTrip.getDepartureTime().plus(Duration.ofMinutes(
                    resolveStopOffsetMins(otherStops, existing.getBoardingStopOrder(), 0)));
            Instant otherAlightAt = otherTrip.getDepartureTime().plus(Duration.ofMinutes(
                    resolveStopOffsetMins(otherStops, existing.getAlightingStopOrder(), 15)));
            Location otherBoardLoc = existing.getBoardingLocation() != null
                    ? existing.getBoardingLocation()
                    : resolveStopLocation(otherTrip, otherStops, existing.getBoardingStopOrder(), true);
            Location otherAlightLoc = existing.getAlightingLocation() != null
                    ? existing.getAlightingLocation()
                    : resolveStopLocation(otherTrip, otherStops, existing.getAlightingStopOrder(), false);

            long gapBoardMins = Math.abs(Duration.between(otherBoardAt, effectiveBoardingTime).toMinutes());
            if (gapBoardMins < overlapMins) {
                boolean validTransferAfter = isValidTransfer(otherAlightAt, effectiveBoardingTime, otherAlightLoc, boardingLoc);
                boolean validTransferBefore = isValidTransfer(effectiveAlightingTime, otherBoardAt, alightingLoc, otherBoardLoc);
                if (!validTransferAfter && !validTransferBefore) {
                    throw new ApiException(HttpStatus.CONFLICT,
                            "Bạn đã có vé chuyến " + TIME_FMT.format(otherBoardAt) + ", lệch dưới " + overlapMins + " phút");
                }
            }
        }

        // 7. Generate unique ticket code
        String ticketCode = generateUniqueTicketCode();

        // 8. Segment-aware seat allocation or FIFO waitlist
        List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
        int maxOccupiedOnSegment = SegmentOccupancyHelper.maxOccupiedOnRange(occupied, boardingOrder, alightingOrder);

        String normalizedPayMethod = paymentMethodReq != null ? paymentMethodReq.trim().toUpperCase() : "";
        boolean usePass = hasValidPass && !"WALLET".equals(normalizedPayMethod) && !"PAYOS".equals(normalizedPayMethod);

        Reservation reservation = new Reservation();
        reservation.setTrip(trip);
        reservation.setUser(user);
        reservation.setTicketCode(ticketCode);
        reservation.setEntryType(EntryType.BOOKED);
        reservation.setBookingType(usePass ? "PASS" : "SINGLE_TRIP");
        reservation.setBoardingLocation(boardingLoc);
        reservation.setAlightingLocation(alightingLoc);
        reservation.setBoardingStopOrder(boardingOrder);
        reservation.setAlightingStopOrder(alightingOrder);

        Integer waitlistPosition = null;
        if (maxOccupiedOnSegment < trip.getCapacity()) {
            if (usePass) {
                reservation.setStatus(ReservationStatus.CONFIRMED);
            } else {
                int singleTripPrice = configService.getInt("single_trip_price", 7000);
                boolean forcePayos = "PAYOS".equals(normalizedPayMethod);
                boolean forceWallet = "WALLET".equals(normalizedPayMethod);
                if (forceWallet && user.getWalletBalance() < singleTripPrice) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Số dư Ví F-BUS không đủ 7.000đ");
                }
                if (!forcePayos && user.getWalletBalance() >= singleTripPrice) {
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

        String vCode = trip.getVehicleCode() != null
                ? trip.getVehicleCode()
                : (trip.getVehicle() != null ? trip.getVehicle().getVehicleCode() : null);
        String vPlate = trip.getVehicle() != null ? trip.getVehicle().getLicensePlate() : null;
        TripBrief tripBrief = new TripBrief(
                trip.getId(),
                effectiveBoardingTime,
                boardingLoc.getName(),
                alightingLoc.getName(),
                vCode,
                vPlate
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

        Instant effectiveBoardingTime = resolveEffectiveBoardingTime(trip, reservation);

        // 3. Strike check if cancelling CONFIRMED after effectiveBoardingTime - cutoff_cancel_mins
        boolean strikeApplied = false;
        int cutoffCancelMins = configService.getInt("cutoff_cancel_mins", 30);
        if (wasConfirmed && now.isAfter(effectiveBoardingTime.minus(Duration.ofMinutes(cutoffCancelMins)))) {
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

        // 5. Segment-aware FIFO waitlist promotion (can promote multiple non-overlapping riders)
        String promotedCode = null;
        if (heldSeat && trip.getBoardingOpenedAt() == null) {
            List<String> promotedCodes = promoteEligibleWaitlistForTrip(trip, now);
            if (!promotedCodes.isEmpty()) {
                promotedCode = String.join(",", promotedCodes);
            }
        }

        return new CancelReservationResponse(
                strikeApplied ? "Đã hủy vé (tính +1 Strike do hủy muộn)" : "Đã hủy vé thành công",
                ReservationStatus.CANCELLED.name(),
                strikeApplied,
                promotedCode
        );
    }

    @Transactional
    public List<String> promoteEligibleWaitlistForTrip(Trip trip, Instant now) {
        if (trip.getStatus() != TripStatus.OPEN || trip.getBoardingOpenedAt() != null) {
            return List.of();
        }
        int boardingOpenMins = configService.getInt("boarding_open_mins", 15);
        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();

        List<Reservation> occupied = new ArrayList<>(reservationRepo.findByTripIdAndStatusIn(trip.getId(), OCCUPIED_STATUSES));
        List<Reservation> waitlisted = reservationRepo.findByTripIdAndStatusOrderByWaitlistSeqAscForUpdate(
                trip.getId(), ReservationStatus.WAITLISTED);

        List<String> promotedCodes = new ArrayList<>();
        for (Reservation candidate : waitlisted) {
            Instant candidateBoardAt = trip.getDepartureTime().plus(Duration.ofMinutes(
                    resolveStopOffsetMins(stops, candidate.getBoardingStopOrder(), 0)));
            boolean inBoardingWindow = !now.isBefore(candidateBoardAt.minus(Duration.ofMinutes(boardingOpenMins)));
            if (inBoardingWindow) {
                continue;
            }
            int maxSeg = SegmentOccupancyHelper.maxOccupiedOnRange(
                    occupied, candidate.getBoardingStopOrder(), candidate.getAlightingStopOrder());
            if (maxSeg < trip.getCapacity()) {
                promoteWaitlistedReservation(candidate, trip, now);
                occupied.add(candidate);
                promotedCodes.add(candidate.getTicketCode());
            }
        }
        return promotedCodes;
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
            Instant effectiveBoardingTime = resolveEffectiveBoardingTime(trip, r);
            Instant cancelDeadline = effectiveBoardingTime.minus(Duration.ofMinutes(cutoffCancelMins));
            String originName = r.getBoardingLocation() != null
                    ? r.getBoardingLocation().getName()
                    : trip.getOrigin().getName();
            String destName = r.getAlightingLocation() != null
                    ? r.getAlightingLocation().getName()
                    : trip.getDestination().getName();
            String vCode = trip.getVehicleCode() != null
                    ? trip.getVehicleCode()
                    : (trip.getVehicle() != null ? trip.getVehicle().getVehicleCode() : null);
            String vPlate = trip.getVehicle() != null ? trip.getVehicle().getLicensePlate() : null;
            TripBrief tripBrief = new TripBrief(
                    trip.getId(),
                    effectiveBoardingTime,
                    originName,
                    destName,
                    vCode,
                    vPlate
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
                    r.getPaymentExpiresAt(),
                    r.getBoardingStopOrder(),
                    r.getAlightingStopOrder(),
                    originName,
                    destName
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

    public Instant resolveEffectiveBoardingTime(Trip trip, Reservation reservation) {
        if (trip.getRoute() == null || reservation.getBoardingStopOrder() <= 1) {
            return trip.getDepartureTime();
        }
        List<RouteStop> stops = routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId());
        int offset = resolveStopOffsetMins(stops, reservation.getBoardingStopOrder(), 0);
        return trip.getDepartureTime().plus(Duration.ofMinutes(offset));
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

    private Location resolveStopLocation(Trip trip, List<RouteStop> stops, int stopOrder, boolean isOriginFallback) {
        for (RouteStop rs : stops) {
            if (rs.getStopOrder() == stopOrder) {
                return rs.getLocation();
            }
        }
        return isOriginFallback ? trip.getOrigin() : trip.getDestination();
    }

    private int resolveStopOffsetMins(List<RouteStop> stops, int stopOrder, int defaultMins) {
        for (RouteStop rs : stops) {
            if (rs.getStopOrder() == stopOrder) {
                return rs.getEstimatedOffsetMins();
            }
        }
        return defaultMins;
    }

    private boolean isValidTransfer(Instant leg1AlightAt, Instant leg2BoardAt, Location leg1AlightLoc, Location leg2BoardLoc) {
        long transferGapMins = Duration.between(leg1AlightAt, leg2BoardAt).toMinutes();
        if (transferGapMins < MIN_TRANSFER_MINS || transferGapMins > MAX_TRANSFER_MINS) {
            return false;
        }
        if (leg1AlightLoc == null || leg2BoardLoc == null) {
            return false;
        }
        if (leg1AlightLoc.getId().equals(leg2BoardLoc.getId())) {
            return true;
        }
        double distKm = SegmentOccupancyHelper.haversineKm(
                leg1AlightLoc.getLat(), leg1AlightLoc.getLng(),
                leg2BoardLoc.getLat(), leg2BoardLoc.getLng()
        );
        return distKm <= TRANSFER_WALK_RADIUS_KM;
    }
}
