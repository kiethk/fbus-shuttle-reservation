package vn.edu.fpt.fbus.reservation.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.admin.entity.AuditLog;
import vn.edu.fpt.fbus.admin.repository.AuditLogRepository;
import vn.edu.fpt.fbus.admin.service.SystemConfigService;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.notification.service.NotificationService;
import vn.edu.fpt.fbus.pass.dto.CheckoutResponse;
import vn.edu.fpt.fbus.pass.entity.MonthlyPass;
import vn.edu.fpt.fbus.pass.repository.MonthlyPassRepository;
import vn.edu.fpt.fbus.pass.service.PassService;
import vn.edu.fpt.fbus.reservation.dto.BoardingScanResponse;
import vn.edu.fpt.fbus.reservation.dto.DepartStopResponse;
import vn.edu.fpt.fbus.reservation.dto.RosterConfirmedItem;
import vn.edu.fpt.fbus.reservation.dto.RosterResponse;
import vn.edu.fpt.fbus.reservation.dto.RosterStats;
import vn.edu.fpt.fbus.reservation.dto.RosterStopItem;
import vn.edu.fpt.fbus.reservation.dto.RosterTripSummary;
import vn.edu.fpt.fbus.reservation.dto.RosterWaitlistItem;
import vn.edu.fpt.fbus.reservation.dto.WalkInPayRequest;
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

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class BoardingService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm").withZone(VN_ZONE);
    private static final List<ReservationStatus> OCCUPIED_STATUSES =
            List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.BOARDED);
    private static final List<ReservationStatus> ACTIVE_STATUSES =
            List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED);
    private static final List<ReservationStatus> SCAN_LOOKUP_STATUSES =
            List.of(ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED,
                    ReservationStatus.PENDING_PAYMENT, ReservationStatus.CANCELLED, ReservationStatus.NO_SHOW, ReservationStatus.EXPIRED);

    private final TripRepository tripRepo;
    private final RouteStopRepository routeStopRepo;
    private final ReservationRepository reservationRepo;
    private final ReservationService reservationService;
    private final UserRepository userRepo;
    private final SystemConfigService configService;
    private final NotificationService notificationService;
    private final AuditLogRepository auditLogRepo;
    private final MonthlyPassRepository monthlyPassRepo;
    private final PassService passService;

    public BoardingService(
            TripRepository tripRepo,
            RouteStopRepository routeStopRepo,
            ReservationRepository reservationRepo,
            ReservationService reservationService,
            UserRepository userRepo,
            SystemConfigService configService,
            NotificationService notificationService,
            AuditLogRepository auditLogRepo,
            MonthlyPassRepository monthlyPassRepo,
            PassService passService) {
        this.tripRepo = tripRepo;
        this.routeStopRepo = routeStopRepo;
        this.reservationRepo = reservationRepo;
        this.reservationService = reservationService;
        this.userRepo = userRepo;
        this.configService = configService;
        this.notificationService = notificationService;
        this.auditLogRepo = auditLogRepo;
        this.monthlyPassRepo = monthlyPassRepo;
        this.passService = passService;
    }

    @Transactional(readOnly = true)
    public RosterResponse getRoster(UUID tripId) {
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));

        List<RouteStop> routeStops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        Map<Integer, String> stopNameByOrder = new java.util.HashMap<>();
        List<RosterStopItem> stopItems = new ArrayList<>();
        for (RouteStop rs : routeStops) {
            stopNameByOrder.put(rs.getStopOrder(), rs.getLocation().getName());
            stopItems.add(new RosterStopItem(
                    rs.getStopOrder(),
                    rs.getLocation().getId(),
                    rs.getLocation().getName(),
                    rs.getEstimatedOffsetMins()
            ));
        }
        if (stopItems.isEmpty()) {
            stopNameByOrder.put(1, trip.getOrigin().getName());
            stopNameByOrder.put(2, trip.getDestination().getName());
            stopItems.add(new RosterStopItem(1, trip.getOrigin().getId(), trip.getOrigin().getName(), 0));
            stopItems.add(new RosterStopItem(2, trip.getDestination().getId(), trip.getDestination().getName(), 30));
        }

        List<Reservation> all = reservationRepo.findAllByTripIdWithUser(tripId);
        List<RosterConfirmedItem> confirmed = new ArrayList<>();
        List<RosterWaitlistItem> waitlist = new ArrayList<>();

        long confirmedCount = 0;
        long boardedCount = 0;
        long noShowCount = 0;
        long occupiedCount = 0;

        List<Reservation> waitlistedRaw = new ArrayList<>();
        for (Reservation r : all) {
            switch (r.getStatus()) {
                case CONFIRMED -> {
                    confirmedCount++;
                    occupiedCount++;
                    confirmed.add(toConfirmedItem(r, stopNameByOrder, trip));
                }
                case BOARDED -> {
                    confirmedCount++;
                    boardedCount++;
                    occupiedCount++;
                    confirmed.add(toConfirmedItem(r, stopNameByOrder, trip));
                }
                case NO_SHOW -> {
                    noShowCount++;
                    confirmed.add(toConfirmedItem(r, stopNameByOrder, trip));
                }
                case PENDING_PAYMENT -> {
                    occupiedCount++;
                    confirmed.add(toConfirmedItem(r, stopNameByOrder, trip));
                }
                case WAITLISTED -> waitlistedRaw.add(r);
                case CANCELLED, EXPIRED -> { }
            }
        }

        waitlistedRaw.sort(Comparator.comparing(r -> r.getWaitlistSeq() != null ? r.getWaitlistSeq() : Integer.MAX_VALUE));
        for (int i = 0; i < waitlistedRaw.size(); i++) {
            Reservation r = waitlistedRaw.get(i);
            waitlist.add(new RosterWaitlistItem(
                    r.getId(),
                    r.getUser().getStudentId(),
                    r.getUser().getFullName(),
                    r.getTicketCode(),
                    r.getStatus().name(),
                    i + 1
            ));
        }

        long availableSeats = Math.max(0, trip.getCapacity() - occupiedCount);
        RosterTripSummary tripSummary = toTripSummary(trip, stopItems);
        RosterStats stats = new RosterStats(
                confirmedCount,
                boardedCount,
                noShowCount,
                waitlist.size(),
                availableSeats
        );
        return new RosterResponse(tripSummary, stats, confirmed, waitlist);
    }

    @Transactional
    public RosterTripSummary openDemoBoarding(UUID tripId) {
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không ở trạng thái OPEN");
        }
        if (trip.getBoardingOpenedAt() == null) {
            trip.setBoardingOpenedAt(Instant.now());
            trip = tripRepo.save(trip);
        }
        List<RosterStopItem> stopItems = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId()).stream()
                        .map(rs -> new RosterStopItem(
                                rs.getStopOrder(),
                                rs.getLocation().getId(),
                                rs.getLocation().getName(),
                                rs.getEstimatedOffsetMins()))
                        .toList()
                : List.of(
                        new RosterStopItem(1, trip.getOrigin().getId(), trip.getOrigin().getName(), 0),
                        new RosterStopItem(2, trip.getDestination().getId(), trip.getDestination().getName(), 30));
        return toTripSummary(trip, stopItems);
    }

    @Transactional
    public BoardingScanResponse scan(UUID tripId, String rawIdentifier) {
        String identifier = rawIdentifier.trim();
        Instant now = Instant.now();

        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến đã xuất bến hoặc bị hủy");
        }
        assertWithinBoardingWindow(trip, now);

        Reservation reservation;
        if (identifier.toUpperCase().startsWith("FBUS-")) {
            reservation = reservationRepo.findByTicketCodeWithTripAndUser(identifier)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy mã vé " + identifier));
        } else {
            List<Reservation> byStudent = reservationRepo.findByTripAndStudentIdAndStatusIn(
                    tripId, identifier, List.of(
                            ReservationStatus.CONFIRMED,
                            ReservationStatus.WAITLISTED,
                            ReservationStatus.BOARDED,
                            ReservationStatus.PENDING_PAYMENT,
                            ReservationStatus.NO_SHOW));
            if (byStudent.isEmpty()) {
                return handleUnifiedWalkInCascade(trip, identifier.toUpperCase(), now);
            }
            reservation = byStudent.getFirst();
        }

        if (!reservation.getTrip().getId().equals(tripId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Vé thuộc chuyến khác (" + TIME_FMT.format(reservation.getTrip().getDepartureTime()) + ")");
        }

        Reservation locked = reservationRepo.findByIdForUpdate(reservation.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy vé"));

        String action;
        switch (locked.getStatus()) {
            case CONFIRMED -> {
                locked.setStatus(ReservationStatus.BOARDED);
                locked.setBoardedAt(now);
                reservationRepo.save(locked);
                action = "BOARDED";
            }
            case WAITLISTED -> {
                if (!isInBoardingWindow(trip, now)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Chưa tới giờ vớt chỗ");
                }
                List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
                int maxOnSegment = SegmentOccupancyHelper.maxOccupiedOnRange(
                        occupied, locked.getBoardingStopOrder(), locked.getAlightingStopOrder());
                if (maxOnSegment >= trip.getCapacity()) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã đủ chỗ trên chặng này");
                }
                locked.setStatus(ReservationStatus.BOARDED);
                locked.setBoardedAt(now);
                reservationRepo.save(locked);
                action = "WAITLIST_BOARDED";
            }
            case BOARDED -> throw new ApiException(HttpStatus.CONFLICT, "Sinh viên đã lên xe");
            case PENDING_PAYMENT -> {
                User stu = locked.getUser();
                int price = configService.getInt("single_trip_price", 7000);
                return new BoardingScanResponse(
                        locked.getId(), "PAYMENT_REQUIRED", locked.getTicketCode(),
                        stu.getStudentId(), stu.getFullName(), "PAYMENT_REQUIRED",
                        stu.getWalletBalance(), price);
            }
            case CANCELLED, NO_SHOW, EXPIRED -> throw new ApiException(HttpStatus.CONFLICT, "Vé không còn hiệu lực");
            default -> throw new ApiException(HttpStatus.CONFLICT, "Trạng thái vé không hợp lệ");
        }

        User student = locked.getUser();
        return new BoardingScanResponse(
                locked.getId(),
                action,
                locked.getTicketCode(),
                student.getStudentId(),
                student.getFullName(),
                locked.getStatus().name()
        );
    }

    @Transactional
    public BoardingScanResponse markNoShow(UUID tripId, UUID reservationId) {
        Instant now = Instant.now();
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không ở trạng thái OPEN");
        }
        assertWithinBoardingWindow(trip, now);

        Reservation reservation = reservationRepo.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy vé"));
        if (!reservation.getTrip().getId().equals(tripId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vé không thuộc chuyến này");
        }
        if (reservation.getStatus() != ReservationStatus.CONFIRMED) {
            throw new ApiException(HttpStatus.CONFLICT, "Chỉ có thể đánh dấu No-show cho vé CONFIRMED");
        }

        reservation.setStatus(ReservationStatus.NO_SHOW);
        reservation.setNoShowAt(now);
        reservationRepo.save(reservation);

        User student = userRepo.findByIdForUpdate(reservation.getUser().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên"));
        applyStrike(student, trip, now);

        return new BoardingScanResponse(
                reservation.getId(),
                "NO_SHOW",
                reservation.getTicketCode(),
                student.getStudentId(),
                student.getFullName(),
                reservation.getStatus().name()
        );
    }

    @Transactional
    public BoardingScanResponse undoNoShow(UUID tripId, UUID reservationId) {
        Instant now = Instant.now();
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không ở trạng thái OPEN");
        }

        Reservation reservation = reservationRepo.findByIdForUpdate(reservationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy vé"));
        if (!reservation.getTrip().getId().equals(tripId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Vé không thuộc chuyến này");
        }
        if (reservation.getStatus() != ReservationStatus.NO_SHOW) {
            throw new ApiException(HttpStatus.CONFLICT, "Vé không ở trạng thái NO_SHOW");
        }

        List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
        int maxOnSegment = SegmentOccupancyHelper.maxOccupiedOnRange(
                occupied, reservation.getBoardingStopOrder(), reservation.getAlightingStopOrder());
        if (maxOnSegment >= trip.getCapacity()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã đủ chỗ trên chặng này, không thể hoàn tác No-show");
        }

        reservation.setStatus(ReservationStatus.BOARDED);
        reservation.setBoardedAt(now);
        reservation.setNoShowAt(null);
        reservationRepo.save(reservation);

        User student = userRepo.findByIdForUpdate(reservation.getUser().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên"));
        int maxStrikes = configService.getInt("max_strikes", 3);
        if (student.getStrikeCount() > 0) {
            student.setStrikeCount(student.getStrikeCount() - 1);
        } else if (student.getLockedUntil() != null && student.getLockedUntil().isAfter(now)) {
            student.setLockedUntil(null);
            student.setStrikeCount(Math.max(0, maxStrikes - 1));
        }
        userRepo.save(student);

        return new BoardingScanResponse(
                reservation.getId(),
                "UNDO_NO_SHOW",
                reservation.getTicketCode(),
                student.getStudentId(),
                student.getFullName(),
                reservation.getStatus().name()
        );
    }

    private BoardingScanResponse handleUnifiedWalkInCascade(Trip trip, String studentId, Instant now) {
        User student = userRepo.findByStudentIdIgnoreCase(studentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                        "Không tìm thấy sinh viên " + studentId + " trong hệ thống"));

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        int lastStopOrder = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        int boardingOrder = Math.max(1, Math.min(trip.getCurrentBoardingStopOrder(), lastStopOrder - 1));
        int alightingOrder = lastStopOrder;

        List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(trip.getId(), OCCUPIED_STATUSES);
        int maxOnSegment = SegmentOccupancyHelper.maxOccupiedOnRange(occupied, boardingOrder, alightingOrder);
        if (maxOnSegment >= trip.getCapacity()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã đủ chỗ, không thể đón thêm khách trực tiếp");
        }

        int overlapMins = configService.getInt("overlap_window_mins", 60);
        Instant windowStart = trip.getDepartureTime().minus(Duration.ofMinutes(overlapMins - 1L));
        Instant windowEnd = trip.getDepartureTime().plus(Duration.ofMinutes(overlapMins - 1L));
        if (!reservationRepo.findUserReservationsInWindow(student.getId(), ACTIVE_STATUSES, windowStart, windowEnd).isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Sinh viên đã có vé chuyến khác lệch dưới " + overlapMins + " phút");
        }

        // Tier 3: Active F-BUS Pass -> board immediately (0đ)
        boolean hasActivePass = monthlyPassRepo.findTopByUserIdOrderByValidUntilDesc(student.getId())
                .map(MonthlyPass::getValidUntil)
                .map(vu -> vu.isAfter(now))
                .orElse(false);

        if (hasActivePass) {
            Reservation created = createWalkInReservation(
                    trip, student, stops, boardingOrder, alightingOrder,
                    ReservationStatus.BOARDED, "PASS", 0, now);
            return new BoardingScanResponse(
                    created.getId(), "WALK_IN_PASS", created.getTicketCode(),
                    student.getStudentId(), student.getFullName(), created.getStatus().name());
        }

        // Tier 4a: F-BUS Wallet >= single_trip_price -> auto-deduct & board immediately
        int price = configService.getInt("single_trip_price", 7000);
        User lockedStudent = userRepo.findByIdForUpdate(student.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên"));
        if (lockedStudent.getWalletBalance() >= price) {
            lockedStudent.setWalletBalance(lockedStudent.getWalletBalance() - price);
            userRepo.save(lockedStudent);
            Reservation created = createWalkInReservation(
                    trip, lockedStudent, stops, boardingOrder, alightingOrder,
                    ReservationStatus.BOARDED, "SINGLE_TRIP", price, now);
            return new BoardingScanResponse(
                    created.getId(), "WALK_IN_WALLET", created.getTicketCode(),
                    lockedStudent.getStudentId(), lockedStudent.getFullName(), created.getStatus().name(),
                    lockedStudent.getWalletBalance(), price);
        }

        // Tier 4b: No Pass & Wallet insufficient -> prompt Coordinator for QR or Cash settlement
        return new BoardingScanResponse(
                null, "PAYMENT_REQUIRED", null,
                lockedStudent.getStudentId(), lockedStudent.getFullName(), "PAYMENT_REQUIRED",
                lockedStudent.getWalletBalance(), price);
    }

    @Transactional
    public Map<String, Object> walkInPay(UUID tripId, WalkInPayRequest req) {
        Instant now = Instant.now();
        String studentId = req.studentId().trim().toUpperCase();
        String method = req.method().trim().toUpperCase();

        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không ở trạng thái OPEN");
        }
        assertWithinBoardingWindow(trip, now);

        User student = userRepo.findByStudentIdIgnoreCase(studentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên " + studentId));

        List<Reservation> existingActive = reservationRepo.findByTripAndStudentIdAndStatusIn(
                tripId, student.getStudentId(), ACTIVE_STATUSES);
        Reservation existingPending = existingActive.stream()
                .filter(r -> r.getStatus() == ReservationStatus.PENDING_PAYMENT)
                .findFirst()
                .orElse(null);

        if (!existingActive.isEmpty() && existingPending == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Sinh viên đã có vé trên chuyến này");
        }

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        int lastStopOrder = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        int boardingOrder = req.boardingStopOrder() != null
                ? req.boardingStopOrder()
                : Math.max(1, Math.min(trip.getCurrentBoardingStopOrder(), lastStopOrder - 1));
        int alightingOrder = req.alightingStopOrder() != null ? req.alightingStopOrder() : lastStopOrder;

        if (existingPending == null) {
            List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
            if (SegmentOccupancyHelper.maxOccupiedOnRange(occupied, boardingOrder, alightingOrder) >= trip.getCapacity()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã đủ chỗ trên chặng này");
            }
        }

        int price = configService.getInt("single_trip_price", 7000);
        if ("CASH".equals(method)) {
            Reservation created;
            if (existingPending != null) {
                existingPending.setStatus(ReservationStatus.BOARDED);
                existingPending.setPaidAmount(price);
                existingPending.setPaymentExpiresAt(null);
                existingPending.setBoardedAt(now);
                created = reservationRepo.save(existingPending);
            } else {
                created = createWalkInReservation(
                        trip, student, stops, boardingOrder, alightingOrder,
                        ReservationStatus.BOARDED, "SINGLE_TRIP", price, now);
            }
            Map<String, Object> resp = new java.util.LinkedHashMap<>();
            resp.put("action", "WALK_IN_CASH");
            resp.put("reservationId", created.getId());
            resp.put("ticketCode", created.getTicketCode());
            resp.put("studentId", student.getStudentId());
            resp.put("fullName", student.getFullName());
            resp.put("amount", price);
            return resp;
        }

        if ("QR".equals(method)) {
            Reservation pending;
            if (existingPending != null) {
                existingPending.setPaymentExpiresAt(now.plus(Duration.ofMinutes(5)));
                pending = reservationRepo.saveAndFlush(existingPending);
            } else {
                pending = createWalkInReservation(
                        trip, student, stops, boardingOrder, alightingOrder,
                        ReservationStatus.PENDING_PAYMENT, "SINGLE_TRIP", 0, now);
                pending.setPaymentExpiresAt(now.plus(Duration.ofMinutes(5)));
                pending = reservationRepo.saveAndFlush(pending);
            }

            CheckoutResponse checkout = passService.checkoutSingleTrip(student, pending.getId());
            Map<String, Object> resp = new java.util.LinkedHashMap<>();
            resp.put("action", "QR_CREATED");
            resp.put("reservationId", pending.getId());
            resp.put("ticketCode", pending.getTicketCode());
            resp.put("studentId", student.getStudentId());
            resp.put("fullName", student.getFullName());
            resp.put("orderCode", checkout.orderCode());
            resp.put("amount", checkout.amount());
            resp.put("qrCode", checkout.qrCode());
            resp.put("checkoutUrl", checkout.checkoutUrl());
            resp.put("mockMode", checkout.mockMode());
            return resp;
        }

        throw new ApiException(HttpStatus.BAD_REQUEST, "Phương thức thanh toán phải là CASH hoặc QR");
    }

    private Reservation createWalkInReservation(
            Trip trip,
            User student,
            List<RouteStop> stops,
            int boardingOrder,
            int alightingOrder,
            ReservationStatus status,
            String bookingType,
            int paidAmount,
            Instant now) {
        Location boardingLoc = stops.stream()
                .filter(s -> s.getStopOrder() == boardingOrder)
                .map(RouteStop::getLocation)
                .findFirst()
                .orElse(trip.getOrigin());
        Location alightingLoc = stops.stream()
                .filter(s -> s.getStopOrder() == alightingOrder)
                .map(RouteStop::getLocation)
                .findFirst()
                .orElse(trip.getDestination());

        Reservation walkIn = new Reservation();
        walkIn.setTrip(trip);
        walkIn.setUser(student);
        walkIn.setTicketCode(reservationService.generateUniqueTicketCode());
        walkIn.setStatus(status);
        walkIn.setEntryType(EntryType.WALK_IN);
        walkIn.setBookingType(bookingType);
        walkIn.setPaidAmount(paidAmount);
        walkIn.setBoardingStopOrder(boardingOrder);
        walkIn.setAlightingStopOrder(alightingOrder);
        walkIn.setBoardingLocation(boardingLoc);
        walkIn.setAlightingLocation(alightingLoc);
        if (status == ReservationStatus.BOARDED) {
            walkIn.setBoardedAt(now);
        }
        return reservationRepo.save(walkIn);
    }

    @Transactional
    public BoardingScanResponse walkIn(UUID tripId, String rawStudentId) {
        return walkIn(tripId, rawStudentId, null, null);
    }

    @Transactional
    public BoardingScanResponse walkIn(UUID tripId, String rawStudentId, Integer boardingStopReq, Integer alightingStopReq) {
        Instant now = Instant.now();
        String studentId = rawStudentId.trim().toUpperCase();

        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không ở trạng thái OPEN");
        }
        assertWithinBoardingWindow(trip, now);

        User student = userRepo.findByStudentIdIgnoreCase(studentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên " + studentId));

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        int lastStopOrder = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        int boardingOrder = boardingStopReq != null ? boardingStopReq : Math.min(trip.getCurrentBoardingStopOrder(), lastStopOrder - 1);
        int alightingOrder = alightingStopReq != null ? alightingStopReq : lastStopOrder;
        if (boardingOrder < 1 || alightingOrder > lastStopOrder || boardingOrder >= alightingOrder) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chặng đón/trả walk-in không hợp lệ");
        }

        List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
        int maxOnSegment = SegmentOccupancyHelper.maxOccupiedOnRange(occupied, boardingOrder, alightingOrder);
        if (maxOnSegment >= trip.getCapacity()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã đủ chỗ trên chặng này");
        }

        if (reservationRepo.existsByTripIdAndUserIdAndStatusIn(tripId, student.getId(), ACTIVE_STATUSES)) {
            throw new ApiException(HttpStatus.CONFLICT, "Sinh viên đã có vé trên chuyến này");
        }

        int overlapMins = configService.getInt("overlap_window_mins", 60);
        Instant windowStart = trip.getDepartureTime().minus(Duration.ofMinutes(overlapMins - 1L));
        Instant windowEnd = trip.getDepartureTime().plus(Duration.ofMinutes(overlapMins - 1L));
        List<Reservation> overlaps = reservationRepo.findUserReservationsInWindow(
                student.getId(), ACTIVE_STATUSES, windowStart, windowEnd);
        if (!overlaps.isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Sinh viên đã có vé chuyến khác lệch dưới " + overlapMins + " phút");
        }

        Location boardingLoc = stops.stream()
                .filter(s -> s.getStopOrder() == boardingOrder)
                .map(RouteStop::getLocation)
                .findFirst()
                .orElse(trip.getOrigin());
        Location alightingLoc = stops.stream()
                .filter(s -> s.getStopOrder() == alightingOrder)
                .map(RouteStop::getLocation)
                .findFirst()
                .orElse(trip.getDestination());

        // Walk-in does NOT require monthly/weekly pass and does NOT block locked_until
        Reservation walkIn = new Reservation();
        walkIn.setTrip(trip);
        walkIn.setUser(student);
        walkIn.setTicketCode(reservationService.generateUniqueTicketCode());
        walkIn.setStatus(ReservationStatus.BOARDED);
        walkIn.setEntryType(EntryType.WALK_IN);
        walkIn.setBookingType("WALK_IN");
        walkIn.setBoardingLocation(boardingLoc);
        walkIn.setAlightingLocation(alightingLoc);
        walkIn.setBoardingStopOrder(boardingOrder);
        walkIn.setAlightingStopOrder(alightingOrder);
        walkIn.setBoardedAt(now);
        walkIn = reservationRepo.save(walkIn);

        return new BoardingScanResponse(
                walkIn.getId(),
                "WALK_IN",
                walkIn.getTicketCode(),
                student.getStudentId(),
                student.getFullName(),
                walkIn.getStatus().name()
        );
    }

    @Transactional
    public DepartStopResponse departStop(User coordinator, UUID tripId, Integer stopOrderReq) {
        Instant now = Instant.now();
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến đã xuất bến hoặc bị hủy");
        }
        assertWithinBoardingWindow(trip, now);

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        int totalStops = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        int lastBoardingStop = Math.max(1, totalStops - 1);
        int departedStop = stopOrderReq != null ? stopOrderReq : trip.getCurrentBoardingStopOrder();
        if (departedStop < 1 || departedStop > lastBoardingStop) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Thứ tự trạm không hợp lệ (1.." + lastBoardingStop + ")");
        }

        List<Reservation> all = reservationRepo.findAllByTripIdWithUser(tripId);
        int noShowCount = 0;
        int expiredCount = 0;
        boolean isFinalBoardingStop = departedStop >= lastBoardingStop;

        for (Reservation r : all) {
            if (r.getBoardingStopOrder() <= departedStop) {
                if (r.getStatus() == ReservationStatus.CONFIRMED) {
                    r.setStatus(ReservationStatus.NO_SHOW);
                    r.setNoShowAt(now);
                    reservationRepo.save(r);
                    User student = userRepo.findByIdForUpdate(r.getUser().getId()).orElse(r.getUser());
                    applyStrike(student, trip, now);
                    noShowCount++;
                } else if (r.getStatus() == ReservationStatus.WAITLISTED
                        || r.getStatus() == ReservationStatus.PENDING_PAYMENT) {
                    r.setStatus(ReservationStatus.EXPIRED);
                    reservationRepo.save(r);
                    expiredCount++;
                }
            }
        }

        int nextStop = Math.min(totalStops, departedStop + 1);
        trip.setCurrentBoardingStopOrder(nextStop);
        if (isFinalBoardingStop) {
            trip.setStatus(TripStatus.DEPARTED);
        }
        tripRepo.save(trip);

        AuditLog log = new AuditLog();
        log.setActor(coordinator);
        log.setEntityType("trip");
        log.setEntityId(tripId);
        log.setAction(isFinalBoardingStop ? "DEPART" : "DEPART_STOP");
        log.setReason("Chốt rời trạm " + departedStop + "/" + totalStops);
        log.setNewData(Map.of(
                "departedStopOrder", departedStop,
                "nextStopOrder", nextStop,
                "tripStatus", trip.getStatus().name(),
                "noShowCount", noShowCount,
                "expiredCount", expiredCount
        ));
        auditLogRepo.save(log);

        return new DepartStopResponse(
                trip.getStatus().name(),
                departedStop,
                nextStop,
                totalStops,
                noShowCount,
                expiredCount
        );
    }

    @Transactional
    public Map<String, Object> depart(User coordinator, UUID tripId) {
        Instant now = Instant.now();
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến đã xuất bến hoặc bị hủy");
        }
        assertWithinBoardingWindow(trip, now);

        trip.setStatus(TripStatus.DEPARTED);
        tripRepo.save(trip);

        List<Reservation> all = reservationRepo.findAllByTripIdWithUser(tripId);
        int noShowCount = 0;
        int expiredCount = 0;

        for (Reservation r : all) {
            if (r.getStatus() == ReservationStatus.CONFIRMED) {
                r.setStatus(ReservationStatus.NO_SHOW);
                r.setNoShowAt(now);
                reservationRepo.save(r);
                User student = userRepo.findByIdForUpdate(r.getUser().getId()).orElse(r.getUser());
                applyStrike(student, trip, now);
                noShowCount++;
            } else if (r.getStatus() == ReservationStatus.WAITLISTED
                    || r.getStatus() == ReservationStatus.PENDING_PAYMENT) {
                r.setStatus(ReservationStatus.EXPIRED);
                reservationRepo.save(r);
                expiredCount++;
            }
        }

        AuditLog log = new AuditLog();
        log.setActor(coordinator);
        log.setEntityType("trip");
        log.setEntityId(tripId);
        log.setAction("DEPART");
        log.setReason("Chốt xuất bến");
        log.setNewData(Map.of("status", "DEPARTED", "noShowCount", noShowCount, "expiredCount", expiredCount));
        auditLogRepo.save(log);

        return Map.of(
                "status", TripStatus.DEPARTED.name(),
                "noShowCount", noShowCount,
                "expiredCount", expiredCount
        );
    }

    private boolean isInBoardingWindow(Trip trip, Instant now) {
        int boardingOpenMins = configService.getInt("boarding_open_mins", 15);
        int boardingCloseAfterMins = configService.getInt("boarding_close_after_mins", 60);
        Instant earliest = trip.getDepartureTime().minus(Duration.ofMinutes(boardingOpenMins));
        Instant latest = trip.getDepartureTime().plus(Duration.ofMinutes(boardingCloseAfterMins));
        boolean opened = trip.getBoardingOpenedAt() != null || !now.isBefore(earliest);
        return opened && !now.isAfter(latest);
    }

    private void assertWithinBoardingWindow(Trip trip, Instant now) {
        int boardingOpenMins = configService.getInt("boarding_open_mins", 15);
        int boardingCloseAfterMins = configService.getInt("boarding_close_after_mins", 60);
        Instant earliest = trip.getDepartureTime().minus(Duration.ofMinutes(boardingOpenMins));
        Instant latest = trip.getDepartureTime().plus(Duration.ofMinutes(boardingCloseAfterMins));
        if (trip.getBoardingOpenedAt() == null && now.isBefore(earliest)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Chưa tới khung giờ điểm danh (chỉ mở trước giờ khởi hành " + boardingOpenMins + " phút)"
            );
        }
        if (now.isAfter(latest)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Chuyến đã quá thời gian điểm danh (quá " + boardingCloseAfterMins + " phút sau giờ khởi hành)"
            );
        }
    }

    private void applyStrike(User student, Trip trip, Instant now) {
        int nextStrikes = student.getStrikeCount() + 1;
        int maxStrikes = configService.getInt("max_strikes", 3);
        if (nextStrikes >= maxStrikes) {
            int lockDays = configService.getInt("lock_duration_days", 7);
            student.setStrikeCount(0);
            student.setLockedUntil(now.plus(Duration.ofDays(lockDays)));
            notificationService.createAndSendEmail(
                    student, trip, "STRIKE_LOCKED",
                    "Tài khoản bị khóa đặt chỗ " + lockDays + " ngày",
                    "Bạn đã tích lũy đủ " + maxStrikes + " Strike do hủy muộn/vắng mặt."
            );
        } else {
            student.setStrikeCount(nextStrikes);
        }
        userRepo.save(student);
    }

    private RosterTripSummary toTripSummary(Trip trip, List<RosterStopItem> stops) {
        String vehicleCode = trip.getVehicle() != null
                ? trip.getVehicle().getVehicleCode()
                : trip.getVehicleCode();
        String licensePlate = trip.getVehicle() != null
                ? trip.getVehicle().getLicensePlate()
                : null;
        return new RosterTripSummary(
                trip.getId(),
                trip.getDepartureTime(),
                trip.getOrigin().getName(),
                trip.getDestination().getName(),
                trip.getCapacity(),
                trip.getStatus().name(),
                trip.getBoardingOpenedAt(),
                trip.isBackup(),
                vehicleCode,
                licensePlate,
                trip.getCurrentBoardingStopOrder(),
                stops
        );
    }

    private RosterConfirmedItem toConfirmedItem(
            Reservation r,
            Map<Integer, String> stopNameByOrder,
            Trip trip) {
        int bOrder = r.getBoardingStopOrder();
        int aOrder = r.getAlightingStopOrder();
        String bName = stopNameByOrder.getOrDefault(bOrder, trip.getOrigin().getName());
        String aName = stopNameByOrder.getOrDefault(aOrder, trip.getDestination().getName());
        return new RosterConfirmedItem(
                r.getId(),
                r.getUser().getStudentId(),
                r.getUser().getFullName(),
                r.getTicketCode(),
                r.getStatus().name(),
                r.getEntryType().name(),
                r.getBoardedAt(),
                bOrder,
                bName,
                aName
        );
    }
}
