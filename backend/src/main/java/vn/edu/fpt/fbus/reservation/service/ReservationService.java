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

    public ReservationService(
            ReservationRepository reservationRepo,
            TripRepository tripRepo,
            RouteStopRepository routeStopRepo,
            UserRepository userRepo,
            MonthlyPassRepository passRepo,
            SystemConfigService configService,
            NotificationService notificationService) {
        this.reservationRepo = reservationRepo;
        this.tripRepo = tripRepo;
        this.routeStopRepo = routeStopRepo;
        this.userRepo = userRepo;
        this.passRepo = passRepo;
        this.configService = configService;
        this.notificationService = notificationService;
    }

    @Transactional
    public ReservationResponse book(User authUser, UUID tripId) {
        return book(authUser, tripId, null, null, null);
    }

    @Transactional
    public ReservationResponse book(User authUser, UUID tripId, Integer boardingStopOrderReq, Integer alightingStopOrderReq) {
        return book(authUser, tripId, boardingStopOrderReq, alightingStopOrderReq, null);
    }

    private record BookingValidationContext(
            User user,
            Trip trip,
            int boardingOrder,
            int alightingOrder,
            Location boardingLoc,
            Location alightingLoc,
            Instant effectiveBoardingTime,
            boolean hasValidPass,
            List<Reservation> occupied,
            int maxOccupiedOnSegment
    ) {}

    private BookingValidationContext validateAndResolveBooking(
            User authUser,
            UUID tripId,
            Integer boardingStopOrderReq,
            Integer alightingStopOrderReq,
            Instant now) {
        User user = userRepo.findByIdForUpdate(authUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Tài khoản không tồn tại"));

        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(now)) {
            throw new ApiException(HttpStatus.FORBIDDEN,
                    "Tài khoản bị khóa đặt chỗ đến " + DATE_FMT.format(user.getLockedUntil()));
        }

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
        if (boardingOrder < trip.getCurrentBoardingStopOrder()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã rời trạm đón này");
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

        if (reservationRepo.existsByTripIdAndUserIdAndStatusIn(tripId, user.getId(), ACTIVE_STATUSES)) {
            throw new ApiException(HttpStatus.CONFLICT, "Bạn đã có vé trên chuyến này");
        }

        int maxCancels = configService.getInt("max_cancel_per_trip", 2);
        long prevCancels = reservationRepo.countByTripIdAndUserIdAndStatus(tripId, user.getId(), ReservationStatus.CANCELLED);
        if (prevCancels >= maxCancels) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Bạn đã hết lượt đặt lại chuyến này");
        }

        Instant queryStart = effectiveBoardingTime.minus(Duration.ofHours(4));
        Instant queryEnd = effectiveAlightingTime.plus(Duration.ofHours(4));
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

            if (effectiveBoardingTime.isBefore(otherAlightAt) && otherBoardAt.isBefore(effectiveAlightingTime)) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "Bạn đã có vé chuyến khác trùng khoảng thời gian ("
                                + TIME_FMT.format(otherBoardAt) + " – " + TIME_FMT.format(otherAlightAt) + ")");
            }
        }

        List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
        int maxOccupiedOnSegment = SegmentOccupancyHelper.maxOccupiedOnRange(occupied, boardingOrder, alightingOrder);
        return new BookingValidationContext(
                user, trip, boardingOrder, alightingOrder,
                boardingLoc, alightingLoc, effectiveBoardingTime, hasValidPass, occupied, maxOccupiedOnSegment);
    }

    @Transactional
    public int[] validateForQrBooking(
            User authUser,
            UUID tripId,
            Integer boardingStopOrderReq,
            Integer alightingStopOrderReq) {
        BookingValidationContext ctx = validateAndResolveBooking(
                authUser, tripId, boardingStopOrderReq, alightingStopOrderReq, Instant.now());
        if (ctx.maxOccupiedOnSegment() >= ctx.trip().getCapacity()) {
            throw new ApiException(HttpStatus.CONFLICT, "Chuyến đã hết chỗ trống trên chặng này");
        }
        return new int[]{ctx.boardingOrder(), ctx.alightingOrder()};
    }

    @Transactional
    public Reservation finalizeQrPaidBooking(
            User txUser,
            UUID tripId,
            int boardingOrder,
            int alightingOrder,
            int paidAmount) {
        User user = userRepo.findByIdForUpdate(txUser.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Tài khoản không tồn tại"));
        Trip trip = tripRepo.findByIdForUpdate(tripId).orElse(null);

        if (trip == null || trip.getStatus() != TripStatus.OPEN
                || reservationRepo.existsByTripIdAndUserIdAndStatusIn(tripId, user.getId(), ACTIVE_STATUSES)) {
            user.setWalletBalance(user.getWalletBalance() + paidAmount);
            userRepo.save(user);
            if (trip != null) {
                notificationService.createInApp(
                        user, trip, "SINGLE_TRIP_REFUNDED",
                        "Hoàn tiền vé lượt vào Ví F-BUS",
                        "Chuyến không còn khả dụng hoặc bạn đã có vé — đã hoàn " + paidAmount + "đ vào Ví F-BUS.");
            }
            return null;
        }

        List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
        int maxOccupied = SegmentOccupancyHelper.maxOccupiedOnRange(occupied, boardingOrder, alightingOrder);
        if (maxOccupied >= trip.getCapacity()) {
            user.setWalletBalance(user.getWalletBalance() + paidAmount);
            userRepo.save(user);
            notificationService.createInApp(
                    user, trip, "SINGLE_TRIP_REFUNDED",
                    "Hết chỗ trong lúc thanh toán — Đã hoàn tiền vào Ví",
                    "Ghế cuối vừa có người đặt trước. Hệ thống đã hoàn " + paidAmount + "đ vào Ví F-BUS của bạn.");
            return null;
        }

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        Location boardingLoc = resolveStopLocation(trip, stops, boardingOrder, true);
        Location alightingLoc = resolveStopLocation(trip, stops, alightingOrder, false);

        Reservation reservation = new Reservation();
        reservation.setTrip(trip);
        reservation.setUser(user);
        reservation.setTicketCode(generateUniqueTicketCode());
        reservation.setEntryType(EntryType.BOOKED);
        reservation.setBookingType("SINGLE_TRIP");
        reservation.setStatus(ReservationStatus.CONFIRMED);
        reservation.setPaidAmount(paidAmount);
        reservation.setBoardingLocation(boardingLoc);
        reservation.setAlightingLocation(alightingLoc);
        reservation.setBoardingStopOrder(boardingOrder);
        reservation.setAlightingStopOrder(alightingOrder);
        Reservation saved = reservationRepo.save(reservation);

        notificationService.createInApp(
                user, trip, "SINGLE_TRIP_PAID",
                "Đặt vé lẻ thành công!",
                "Vé " + saved.getTicketCode() + " đã được xác nhận chỗ ngồi.");
        return saved;
    }

    @Transactional
    public ReservationResponse book(
            User authUser,
            UUID tripId,
            Integer boardingStopOrderReq,
            Integer alightingStopOrderReq,
            String paymentMethodReq) {
        Instant now = Instant.now();
        BookingValidationContext ctx = validateAndResolveBooking(
                authUser, tripId, boardingStopOrderReq, alightingStopOrderReq, now);
        User user = ctx.user();
        Trip trip = ctx.trip();
        int boardingOrder = ctx.boardingOrder();
        int alightingOrder = ctx.alightingOrder();
        Location boardingLoc = ctx.boardingLoc();
        Location alightingLoc = ctx.alightingLoc();
        Instant effectiveBoardingTime = ctx.effectiveBoardingTime();
        boolean hasValidPass = ctx.hasValidPass();
        int maxOccupiedOnSegment = ctx.maxOccupiedOnSegment();

        // 7. Generate unique ticket code
        String ticketCode = generateUniqueTicketCode();

        // 8. Segment-aware seat allocation or FIFO waitlist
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
                if ("PAYOS".equals(normalizedPayMethod) || user.getWalletBalance() < singleTripPrice) {
                    throw new ApiException(
                            HttpStatus.BAD_REQUEST,
                            "Số dư Ví F-BUS không đủ " + singleTripPrice
                                    + "đ. Vui lòng nạp thêm vào Ví qua chuyển khoản QR trước khi đặt vé.");
                }
                user.setWalletBalance(user.getWalletBalance() - singleTripPrice);
                userRepo.save(user);
                reservation.setStatus(ReservationStatus.CONFIRMED);
                reservation.setPaidAmount(singleTripPrice);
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
                vPlate,
                Trip.resolvePhase(trip, now),
                trip.getCurrentBoardingStopOrder(),
                trip.getDepartureTime()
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
        if (reservation.getBoardingStopOrder() < trip.getCurrentBoardingStopOrder()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã rời trạm đón, không thể hủy vé");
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
        int cutoffCancelMins = configService.getInt("cutoff_cancel_mins", 30);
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
            boolean pastOnlineCutoff = !now.isBefore(candidateBoardAt.minus(Duration.ofMinutes(cutoffCancelMins)));
            if (pastOnlineCutoff) {
                continue;
            }
            int maxSeg = SegmentOccupancyHelper.maxOccupiedOnRange(
                    occupied, candidate.getBoardingStopOrder(), candidate.getAlightingStopOrder());
            if (maxSeg < trip.getCapacity()) {
                if (promoteWaitlistedReservation(candidate, trip, candidateBoardAt, now)) {
                    occupied.add(candidate);
                    promotedCodes.add(candidate.getTicketCode());
                }
            }
        }
        return promotedCodes;
    }

    @Transactional(readOnly = true)
    public List<MyReservationItem> getMyReservations(User authUser, String tab) {
        boolean isHistory = "history".equalsIgnoreCase(tab);
        List<ReservationStatus> queryStatuses = isHistory
                ? List.of(
                        ReservationStatus.CONFIRMED,
                        ReservationStatus.WAITLISTED,
                        ReservationStatus.BOARDED,
                        ReservationStatus.PENDING_PAYMENT,
                        ReservationStatus.CANCELLED,
                        ReservationStatus.EXPIRED,
                        ReservationStatus.NO_SHOW)
                : ACTIVE_STATUSES;
        List<Reservation> rawList = reservationRepo.findMyReservations(authUser.getId(), queryStatuses);
        List<Reservation> list = rawList.stream().filter(r -> {
            Trip trip = r.getTrip();
            boolean tripClosed = trip.getStatus() != TripStatus.OPEN;
            boolean alightedOnActiveTrip = r.getStatus() == ReservationStatus.BOARDED
                    && trip.getCurrentBoardingStopOrder() >= r.getAlightingStopOrder();
            boolean finished = HISTORY_STATUSES.contains(r.getStatus()) || tripClosed || alightedOnActiveTrip;
            return isHistory == finished;
        }).toList();

        Map<UUID, Integer> positionMap = new HashMap<>();
        if (!isHistory) {
            for (Object[] row : reservationRepo.findDynamicWaitlistPositions(authUser.getId())) {
                UUID resId = (UUID) row[0];
                int pos = ((Number) row[1]).intValue();
                positionMap.put(resId, pos);
            }
        }

        Instant statusNow = Instant.now();
        int cutoffCancelMins = configService.getInt("cutoff_cancel_mins", 30);
        return list.stream().map(r -> {
            Trip trip = r.getTrip();
            boolean tripClosed = trip.getStatus() != TripStatus.OPEN;
            boolean alightedOnActiveTrip = r.getStatus() == ReservationStatus.BOARDED
                    && trip.getCurrentBoardingStopOrder() >= r.getAlightingStopOrder();
            boolean finishedRide = tripClosed || alightedOnActiveTrip;
            String displayStatus = (finishedRide && r.getStatus() == ReservationStatus.BOARDED)
                    ? "COMPLETED"
                    : r.getStatus().name();
            boolean canCancel = (r.getStatus() == ReservationStatus.CONFIRMED
                    || r.getStatus() == ReservationStatus.WAITLISTED
                    || r.getStatus() == ReservationStatus.PENDING_PAYMENT)
                    && trip.getStatus() == TripStatus.OPEN
                    && r.getBoardingStopOrder() >= trip.getCurrentBoardingStopOrder();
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
                    vPlate,
                    Trip.resolvePhase(trip, statusNow),
                    trip.getCurrentBoardingStopOrder(),
                    trip.getDepartureTime()
            );
            Integer waitlistPos = r.getStatus() == ReservationStatus.WAITLISTED
                    ? positionMap.get(r.getId())
                    : null;
            return new MyReservationItem(
                    r.getId(),
                    r.getTicketCode(),
                    displayStatus,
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

    public boolean promoteWaitlistedReservation(Reservation promoted, Trip trip, Instant now) {
        return promoteWaitlistedReservation(promoted, trip, resolveEffectiveBoardingTime(trip, promoted), now);
    }

    public boolean promoteWaitlistedReservation(Reservation promoted, Trip trip, Instant effectiveBoardingTime, Instant now) {
        if (promoted.getUser() == null) {
            return false;
        }
        User promotedUser = userRepo.findByIdForUpdate(promoted.getUser().getId()).orElse(promoted.getUser());
        boolean hasValidPass = passRepo.findTopByUserIdOrderByValidUntilDesc(promotedUser.getId())
                .map(p -> !p.getValidUntil().isBefore(effectiveBoardingTime))
                .orElse(false);

        if (hasValidPass) {
            promoted.setStatus(ReservationStatus.CONFIRMED);
            promoted.setBookingType("PASS");
            reservationRepo.save(promoted);
            notificationService.createAndSendEmail(
                    promotedUser, trip, "PROMOTED",
                    "Bạn đã được đôn lên Có chỗ!",
                    "Vé " + promoted.getTicketCode() + " chuyến " + TIME_FMT.format(effectiveBoardingTime)
                            + " đã được xác nhận chỗ ngồi."
            );
            return true;
        }

        int singleTripPrice = configService.getInt("single_trip_price", 7000);
        if (promotedUser.getWalletBalance() >= singleTripPrice) {
            promotedUser.setWalletBalance(promotedUser.getWalletBalance() - singleTripPrice);
            userRepo.save(promotedUser);
            promoted.setStatus(ReservationStatus.CONFIRMED);
            promoted.setBookingType("SINGLE_TRIP");
            promoted.setPaidAmount(singleTripPrice);
            reservationRepo.save(promoted);
            notificationService.createAndSendEmail(
                    promotedUser, trip, "PROMOTED",
                    "Bạn đã được đôn lên Có chỗ!",
                    "Vé " + promoted.getTicketCode() + " chuyến " + TIME_FMT.format(effectiveBoardingTime)
                            + " đã được xác nhận chỗ ngồi (trừ " + singleTripPrice + "đ từ Ví F-BUS)."
            );
            return true;
        }

        // Never auto-promote into PENDING_PAYMENT trap if user lacks Pass and Wallet balance
        return false;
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
