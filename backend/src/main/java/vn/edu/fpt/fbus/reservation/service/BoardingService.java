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
import java.util.Optional;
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
    private final MonthlyPassRepository passRepo;
    private final SystemConfigService configService;
    private final NotificationService notificationService;
    private final AuditLogRepository auditLogRepo;
    private final PassService passService;

    public BoardingService(
            TripRepository tripRepo,
            RouteStopRepository routeStopRepo,
            ReservationRepository reservationRepo,
            ReservationService reservationService,
            UserRepository userRepo,
            MonthlyPassRepository passRepo,
            SystemConfigService configService,
            NotificationService notificationService,
            AuditLogRepository auditLogRepo,
            PassService passService) {
        this.tripRepo = tripRepo;
        this.routeStopRepo = routeStopRepo;
        this.reservationRepo = reservationRepo;
        this.reservationService = reservationService;
        this.userRepo = userRepo;
        this.passRepo = passRepo;
        this.configService = configService;
        this.notificationService = notificationService;
        this.auditLogRepo = auditLogRepo;
        this.passService = passService;
    }

    @Transactional(readOnly = true)
    public RosterResponse getRoster(UUID tripId) {
        Trip trip = tripRepo.findById(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));

        List<Reservation> all = reservationRepo.findAllByTripIdWithUser(tripId);
        List<RosterConfirmedItem> confirmed = new ArrayList<>();
        List<RosterWaitlistItem> waitlist = new ArrayList<>();
        List<Reservation> occupied = new ArrayList<>();

        long confirmedCount = 0;
        long boardedCount = 0;
        long noShowCount = 0;

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        Map<Integer, String> stopNamesByOrder = new java.util.HashMap<>();
        List<RosterStopItem> stopItems = new ArrayList<>();
        if (stops.isEmpty()) {
            stopNamesByOrder.put(1, trip.getOrigin().getName());
            stopNamesByOrder.put(2, trip.getDestination().getName());
            stopItems.add(new RosterStopItem(1, trip.getOrigin().getName(), trip.getDepartureTime()));
            stopItems.add(new RosterStopItem(2, trip.getDestination().getName(), trip.getDepartureTime().plus(Duration.ofMinutes(30))));
        } else {
            for (RouteStop rs : stops) {
                stopNamesByOrder.put(rs.getStopOrder(), rs.getLocation().getName());
                stopItems.add(new RosterStopItem(
                        rs.getStopOrder(),
                        rs.getLocation().getName(),
                        trip.getDepartureTime().plus(Duration.ofMinutes(rs.getEstimatedOffsetMins()))
                ));
            }
        }

        List<Reservation> waitlistedRaw = new ArrayList<>();
        for (Reservation r : all) {
            switch (r.getStatus()) {
                case CONFIRMED -> {
                    confirmedCount++;
                    occupied.add(r);
                    confirmed.add(toConfirmedItem(r, stopNamesByOrder));
                }
                case BOARDED -> {
                    confirmedCount++;
                    boardedCount++;
                    occupied.add(r);
                    confirmed.add(toConfirmedItem(r, stopNamesByOrder));
                }
                case NO_SHOW -> {
                    noShowCount++;
                    confirmed.add(toConfirmedItem(r, stopNamesByOrder));
                }
                case PENDING_PAYMENT -> occupied.add(r);
                case WAITLISTED -> waitlistedRaw.add(r);
                case CANCELLED, EXPIRED -> { }
            }
        }

        waitlistedRaw.sort(Comparator.comparing(r -> r.getWaitlistSeq() != null ? r.getWaitlistSeq() : Integer.MAX_VALUE));
        for (int i = 0; i < waitlistedRaw.size(); i++) {
            Reservation r = waitlistedRaw.get(i);
            String bName = r.getBoardingLocation() != null
                    ? r.getBoardingLocation().getName()
                    : stopNamesByOrder.getOrDefault(r.getBoardingStopOrder(), trip.getOrigin().getName());
            String aName = r.getAlightingLocation() != null
                    ? r.getAlightingLocation().getName()
                    : stopNamesByOrder.getOrDefault(r.getAlightingStopOrder(), trip.getDestination().getName());
            waitlist.add(new RosterWaitlistItem(
                    r.getId(),
                    resolveStudentId(r),
                    resolveFullName(r),
                    r.getTicketCode(),
                    r.getStatus().name(),
                    i + 1,
                    r.getBoardingStopOrder(),
                    r.getAlightingStopOrder(),
                    bName,
                    aName
            ));
        }

        int lastStop = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        int currentStop = trip.getStatus() == TripStatus.DEPARTED
                ? lastStop
                : Math.min(Math.max(1, trip.getCurrentBoardingStopOrder()), Math.max(1, lastStop - 1));
        int occupiedAtCurrentStop = SegmentOccupancyHelper.maxOccupiedOnRange(
                occupied, Math.min(currentStop, Math.max(1, lastStop - 1)), Math.min(currentStop + 1, lastStop));
        long availableSeats = Math.max(0, trip.getCapacity() - occupiedAtCurrentStop);

        RosterTripSummary tripSummary = toTripSummary(trip, stopItems, currentStop);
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
        final Trip savedTrip = trip;
        List<RouteStop> stops = savedTrip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(savedTrip.getRoute().getId())
                : List.of();
        List<RosterStopItem> stopItems = stops.isEmpty()
                ? List.of(
                        new RosterStopItem(1, savedTrip.getOrigin().getName(), savedTrip.getDepartureTime()),
                        new RosterStopItem(2, savedTrip.getDestination().getName(), savedTrip.getDepartureTime().plus(Duration.ofMinutes(30))))
                : stops.stream()
                        .map(rs -> new RosterStopItem(
                                rs.getStopOrder(),
                                rs.getLocation().getName(),
                                savedTrip.getDepartureTime().plus(Duration.ofMinutes(rs.getEstimatedOffsetMins()))))
                        .toList();
        int lastStop = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        int currentStop = Math.min(Math.max(1, savedTrip.getCurrentBoardingStopOrder()), Math.max(1, lastStop - 1));
        return toTripSummary(savedTrip, stopItems, currentStop);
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
            int currentStop = Math.max(1, trip.getCurrentBoardingStopOrder());
            List<Reservation> byStudent = reservationRepo.findByTripAndStudentIdAndStatusIn(
                    tripId, identifier, ACTIVE_STATUSES).stream()
                    .filter(r -> !(r.getStatus() == ReservationStatus.BOARDED && r.getAlightingStopOrder() <= currentStop))
                    .toList();
            if (byStudent.isEmpty()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "Sinh viên " + identifier + " chưa có vé còn hiệu lực trên chuyến này");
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
        String paymentMode;
        String paymentMessage;

        switch (locked.getStatus()) {
            case CONFIRMED -> {
                int currentStop = Math.max(1, trip.getCurrentBoardingStopOrder());
                String earlyBoardNote = "";
                if (locked.getBoardingStopOrder() > currentStop) {
                    List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
                    int maxEarlySegment = SegmentOccupancyHelper.maxOccupiedOnRange(
                            occupied, currentStop, locked.getBoardingStopOrder());
                    if (maxEarlySegment >= trip.getCapacity()) {
                        throw new ApiException(HttpStatus.BAD_REQUEST,
                                "Đoạn Trạm " + currentStop + " → Trạm " + locked.getBoardingStopOrder()
                                        + " đã đủ chỗ, vui lòng lên đúng tại Trạm " + locked.getBoardingStopOrder());
                    }
                    List<RouteStop> stops = trip.getRoute() != null
                            ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                            : List.of();
                    Location currentLoc = stops.stream()
                            .filter(s -> s.getStopOrder() == currentStop)
                            .map(RouteStop::getLocation)
                            .findFirst()
                            .orElse(trip.getOrigin());
                    earlyBoardNote = " (Lên sớm tại Trạm " + currentStop + ", vé gốc Trạm " + locked.getBoardingStopOrder() + ")";
                    locked.setBoardingStopOrder(currentStop);
                    locked.setBoardingLocation(currentLoc);
                }
                locked.setStatus(ReservationStatus.BOARDED);
                locked.setBoardedAt(now);
                reservationRepo.save(locked);
                action = "BOARDED";
                if ("PASS".equalsIgnoreCase(locked.getBookingType())) {
                    paymentMode = "PASS";
                    paymentMessage = "Đã thanh toán (Thẻ tuần/tháng) — KHÔNG thu tiền" + earlyBoardNote;
                } else {
                    paymentMode = "PAID";
                    paymentMessage = "Đã thanh toán vé lượt — KHÔNG thu tiền" + earlyBoardNote;
                }
            }
            case WAITLISTED -> {
                return walkIn(
                        tripId,
                        resolveStudentId(locked),
                        locked.getBoardingStopOrder(),
                        locked.getAlightingStopOrder(),
                        false
                );
            }
            case BOARDED -> throw new ApiException(HttpStatus.CONFLICT, "Sinh viên đã lên xe");
            case CANCELLED, NO_SHOW, EXPIRED, PENDING_PAYMENT -> throw new ApiException(HttpStatus.CONFLICT, "Vé không còn hiệu lực");
            default -> throw new ApiException(HttpStatus.CONFLICT, "Trạng thái vé không hợp lệ");
        }

        return new BoardingScanResponse(
                locked.getId(),
                action,
                locked.getTicketCode(),
                resolveStudentId(locked),
                resolveFullName(locked),
                locked.getStatus().name(),
                paymentMode,
                0,
                paymentMessage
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

        if (reservation.getUser() != null) {
            User student = userRepo.findByIdForUpdate(reservation.getUser().getId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên"));
            applyStrike(student, trip, now);
        }

        return new BoardingScanResponse(
                reservation.getId(),
                "NO_SHOW",
                reservation.getTicketCode(),
                resolveStudentId(reservation),
                resolveFullName(reservation),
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

        if (reservation.getUser() != null) {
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
        }

        return new BoardingScanResponse(
                reservation.getId(),
                "UNDO_NO_SHOW",
                reservation.getTicketCode(),
                resolveStudentId(reservation),
                resolveFullName(reservation),
                reservation.getStatus().name()
        );
    }

    @Transactional
    public Map<String, Object> walkInPay(UUID tripId, WalkInPayRequest req) {
        String method = req.method().trim().toUpperCase();
        int price = configService.getInt("single_trip_price", 7000);

        if ("CASH".equals(method)) {
            BoardingScanResponse res = walkIn(
                    tripId, req.studentId(), req.boardingStopOrder(), req.alightingStopOrder(), true);
            Map<String, Object> resp = new java.util.LinkedHashMap<>();
            resp.put("action", "WALK_IN_CASH");
            resp.put("reservationId", res.reservationId());
            resp.put("ticketCode", res.ticketCode());
            resp.put("studentId", res.studentId());
            resp.put("fullName", res.fullName());
            resp.put("amount", res.amountDue() > 0 ? res.amountDue() : price);
            return resp;
        }

        if (!"QR".equals(method)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Phương thức thanh toán phải là CASH hoặc QR");
        }

        Instant now = Instant.now();
        String studentId = req.studentId().trim().toUpperCase();
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không ở trạng thái OPEN");
        }
        assertWithinBoardingWindow(trip, now);

        User student = userRepo.findByStudentIdIgnoreCase(studentId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Sinh viên chưa có tài khoản — vui lòng thu tiền mặt tại xe"));

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        int lastStopOrder = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        int boardingOrder = req.boardingStopOrder() != null
                ? req.boardingStopOrder()
                : Math.min(trip.getCurrentBoardingStopOrder(), lastStopOrder - 1);
        int alightingOrder = req.alightingStopOrder() != null ? req.alightingStopOrder() : lastStopOrder;
        if (boardingOrder < 1 || alightingOrder > lastStopOrder || boardingOrder >= alightingOrder) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chặng đón/trả walk-in không hợp lệ");
        }

        List<Reservation> existingActive = reservationRepo.findByTripAndStudentIdAndStatusIn(
                tripId, student.getStudentId(), ACTIVE_STATUSES).stream()
                .filter(r -> !(r.getStatus() == ReservationStatus.BOARDED && r.getAlightingStopOrder() <= boardingOrder))
                .toList();
        Reservation existingPending = existingActive.stream()
                .filter(r -> r.getStatus() == ReservationStatus.PENDING_PAYMENT)
                .findFirst()
                .orElse(null);
        if (!existingActive.isEmpty() && existingPending == null) {
            throw new ApiException(HttpStatus.CONFLICT, "Sinh viên đã có vé trên chuyến này");
        }

        Reservation pending;
        if (existingPending != null) {
            existingPending.setPaymentExpiresAt(now.plus(Duration.ofMinutes(5)));
            pending = reservationRepo.saveAndFlush(existingPending);
        } else {
            List<Reservation> occupied = reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES);
            if (SegmentOccupancyHelper.maxOccupiedOnRange(occupied, boardingOrder, alightingOrder) >= trip.getCapacity()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã đủ chỗ trên chặng này");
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

            Reservation created = new Reservation();
            created.setTrip(trip);
            created.setUser(student);
            created.setTicketCode(reservationService.generateUniqueTicketCode());
            created.setStatus(ReservationStatus.PENDING_PAYMENT);
            created.setEntryType(EntryType.WALK_IN);
            created.setBookingType("SINGLE_TRIP");
            created.setPaidAmount(0);
            created.setBoardingStopOrder(boardingOrder);
            created.setAlightingStopOrder(alightingOrder);
            created.setBoardingLocation(boardingLoc);
            created.setAlightingLocation(alightingLoc);
            created.setPaymentExpiresAt(now.plus(Duration.ofMinutes(5)));
            pending = reservationRepo.saveAndFlush(created);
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

    @Transactional
    public BoardingScanResponse walkIn(UUID tripId, String rawStudentId) {
        return walkIn(tripId, rawStudentId, null, null, true);
    }

    @Transactional
    public BoardingScanResponse walkIn(UUID tripId, String rawStudentId, Integer boardingStopReq, Integer alightingStopReq) {
        return walkIn(tripId, rawStudentId, boardingStopReq, alightingStopReq, true);
    }

    @Transactional
    public BoardingScanResponse walkIn(
            UUID tripId,
            String rawStudentId,
            Integer boardingStopReq,
            Integer alightingStopReq,
            boolean confirmCashPaid) {
        Instant now = Instant.now();
        String studentId = rawStudentId.trim().toUpperCase();

        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến không ở trạng thái OPEN");
        }
        assertWithinBoardingWindow(trip, now);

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
        int boardingOffsetMins = stops.stream()
                .filter(s -> s.getStopOrder() == boardingOrder)
                .mapToInt(RouteStop::getEstimatedOffsetMins)
                .findFirst()
                .orElse(0);
        int alightingOffsetMins = stops.stream()
                .filter(s -> s.getStopOrder() == alightingOrder)
                .mapToInt(RouteStop::getEstimatedOffsetMins)
                .findFirst()
                .orElse(Math.max(15, boardingOffsetMins + 15));
        Instant effectiveBoardingTime = trip.getDepartureTime().plus(Duration.ofMinutes(boardingOffsetMins));
        Instant effectiveAlightingTime = trip.getDepartureTime().plus(Duration.ofMinutes(alightingOffsetMins));

        int singleTripPrice = configService.getInt("single_trip_price", 7000);
        Optional<User> studentOpt = userRepo.findByStudentIdIgnoreCase(studentId);

        int currentStop = Math.max(1, trip.getCurrentBoardingStopOrder());
        // Case 1: Unregistered guest student -> no User created, store guestStudentId
        if (studentOpt.isEmpty()) {
            boolean stillOnBoard = reservationRepo.findByTripAndStudentIdAndStatusIn(tripId, studentId, ACTIVE_STATUSES)
                    .stream()
                    .anyMatch(r -> r.getStatus() == ReservationStatus.BOARDED && r.getAlightingStopOrder() > currentStop);
            if (stillOnBoard) {
                throw new ApiException(HttpStatus.CONFLICT, "Sinh viên đã lên xe");
            }
            if (!confirmCashPaid) {
                return new BoardingScanResponse(
                        null,
                        "PAYMENT_REQUIRED",
                        null,
                        studentId,
                        "Khách vãng lai (" + studentId + ")",
                        "PAYMENT_REQUIRED",
                        "CASH",
                        singleTripPrice,
                        "SV chưa có tài khoản — Thu " + singleTripPrice + "đ tại bến"
                );
            }
            Reservation guestWalkIn = new Reservation();
            guestWalkIn.setTrip(trip);
            guestWalkIn.setUser(null);
            guestWalkIn.setGuestStudentId(studentId);
            guestWalkIn.setTicketCode(reservationService.generateUniqueTicketCode());
            guestWalkIn.setStatus(ReservationStatus.BOARDED);
            guestWalkIn.setEntryType(EntryType.WALK_IN);
            guestWalkIn.setBookingType("WALK_IN");
            guestWalkIn.setPaidAmount(singleTripPrice);
            guestWalkIn.setBoardingLocation(boardingLoc);
            guestWalkIn.setAlightingLocation(alightingLoc);
            guestWalkIn.setBoardingStopOrder(boardingOrder);
            guestWalkIn.setAlightingStopOrder(alightingOrder);
            guestWalkIn.setBoardedAt(now);
            guestWalkIn = reservationRepo.save(guestWalkIn);

            return new BoardingScanResponse(
                    guestWalkIn.getId(),
                    "WALK_IN",
                    guestWalkIn.getTicketCode(),
                    studentId,
                    "Khách vãng lai (" + studentId + ")",
                    guestWalkIn.getStatus().name(),
                    "CASH",
                    singleTripPrice,
                    "Đã thu " + singleTripPrice + "đ tại bến — Đã lên xe"
            );
        }

        // Case 2: Registered student
        User student = userRepo.findByIdForUpdate(studentOpt.get().getId()).orElseThrow();

        // Check existing reservations on this trip
        List<Reservation> existingOnTrip = reservationRepo.findByTripAndStudentIdAndStatusIn(
                tripId, studentId, ACTIVE_STATUSES);
        Reservation existingWaitlist = null;
        for (Reservation r : existingOnTrip) {
            if (r.getStatus() == ReservationStatus.BOARDED && r.getAlightingStopOrder() > currentStop) {
                throw new ApiException(HttpStatus.CONFLICT, "Sinh viên đã lên xe");
            }
            if (r.getStatus() == ReservationStatus.CONFIRMED) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "Sinh viên đã có vé CONFIRMED (" + r.getTicketCode() + ") — vui lòng quét ở ô Mã vé");
            }
            if (r.getStatus() == ReservationStatus.WAITLISTED) {
                existingWaitlist = r;
            }
        }

        List<Reservation> overlappingWaitlists = new ArrayList<>();
        Instant windowStart = effectiveBoardingTime.minus(Duration.ofHours(4));
        Instant windowEnd = effectiveAlightingTime.plus(Duration.ofHours(4));
        List<Reservation> nearby = reservationRepo.findUserReservationsInWindow(
                student.getId(), ACTIVE_STATUSES, windowStart, windowEnd);
        for (Reservation other : nearby) {
            if (other.getTrip().getId().equals(tripId)) {
                continue;
            }
            Trip otherTrip = other.getTrip();
            List<RouteStop> otherStops = otherTrip.getRoute() != null
                    ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(otherTrip.getRoute().getId())
                    : List.of();
            Instant otherBoardAt = otherTrip.getDepartureTime().plus(Duration.ofMinutes(
                    resolveStopOffset(otherStops, other.getBoardingStopOrder(), 0)));
            Instant otherAlightAt = otherTrip.getDepartureTime().plus(Duration.ofMinutes(
                    resolveStopOffset(otherStops, other.getAlightingStopOrder(), 15)));

            if (effectiveBoardingTime.isBefore(otherAlightAt) && otherBoardAt.isBefore(effectiveAlightingTime)) {
                if (other.getStatus() == ReservationStatus.WAITLISTED) {
                    overlappingWaitlists.add(other);
                } else {
                    throw new ApiException(HttpStatus.CONFLICT,
                            "Sinh viên đã có vé chuyến khác trùng khoảng thời gian ("
                                    + TIME_FMT.format(otherBoardAt) + " – " + TIME_FMT.format(otherAlightAt) + ")");
                }
            }
        }

        boolean hasValidPass = passRepo.findTopByUserIdOrderByValidUntilDesc(student.getId())
                .map(p -> !p.getValidUntil().isBefore(effectiveBoardingTime))
                .orElse(false);

        String paymentMode;
        int paidAmount;
        String paymentMessage;
        if (hasValidPass) {
            paymentMode = "PASS";
            paidAmount = 0;
            paymentMessage = "SV có Thẻ tuần/tháng — KHÔNG thu tiền";
        } else if (student.getWalletBalance() >= singleTripPrice) {
            student.setWalletBalance(student.getWalletBalance() - singleTripPrice);
            userRepo.save(student);
            paymentMode = "WALLET";
            paidAmount = singleTripPrice;
            paymentMessage = "Đã trừ " + singleTripPrice + "đ từ Ví F-BUS — KHÔNG thu tiền mặt";
        } else {
            if (!confirmCashPaid) {
                return new BoardingScanResponse(
                        existingWaitlist != null ? existingWaitlist.getId() : null,
                        "PAYMENT_REQUIRED",
                        existingWaitlist != null ? existingWaitlist.getTicketCode() : null,
                        student.getStudentId(),
                        student.getFullName(),
                        "PAYMENT_REQUIRED",
                        "CASH",
                        singleTripPrice,
                        "Chưa có Thẻ & Ví không đủ — Thu " + singleTripPrice + "đ tại bến"
                );
            }
            paymentMode = "CASH";
            paidAmount = singleTripPrice;
            paymentMessage = "Đã thu " + singleTripPrice + "đ tại bến — Đã lên xe";
        }

        Reservation target;
        String action;
        if (existingWaitlist != null) {
            int wlBoard = Math.min(existingWaitlist.getBoardingStopOrder(), currentStop);
            int wlAlight = existingWaitlist.getAlightingStopOrder();
            if (SegmentOccupancyHelper.maxOccupiedOnRange(occupied, wlBoard, wlAlight) >= trip.getCapacity()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã đủ chỗ trên chặng của vé hàng chờ");
            }
            target = reservationRepo.findByIdForUpdate(existingWaitlist.getId()).orElseThrow();
            if (existingWaitlist.getBoardingStopOrder() > currentStop) {
                Location currentLoc = stops.stream()
                        .filter(s -> s.getStopOrder() == currentStop)
                        .map(RouteStop::getLocation)
                        .findFirst()
                        .orElse(trip.getOrigin());
                target.setBoardingStopOrder(currentStop);
                target.setBoardingLocation(currentLoc);
            }
            target.setStatus(ReservationStatus.BOARDED);
            target.setPaidAmount(paidAmount);
            target.setBoardedAt(now);
            target = reservationRepo.save(target);
            action = "WAITLIST_BOARDED";
        } else {
            target = new Reservation();
            target.setTrip(trip);
            target.setUser(student);
            target.setTicketCode(reservationService.generateUniqueTicketCode());
            target.setStatus(ReservationStatus.BOARDED);
            target.setEntryType(EntryType.WALK_IN);
            target.setBookingType("WALK_IN");
            target.setPaidAmount(paidAmount);
            target.setBoardingLocation(boardingLoc);
            target.setAlightingLocation(alightingLoc);
            target.setBoardingStopOrder(boardingOrder);
            target.setAlightingStopOrder(alightingOrder);
            target.setBoardedAt(now);
            target = reservationRepo.save(target);
            action = "WALK_IN";
        }

        // Auto-cancel overlapping WAITLISTED tickets on other trips so student won't be auto-promoted & hit by Strike
        for (Reservation w : overlappingWaitlists) {
            w.setStatus(ReservationStatus.CANCELLED);
            w.setCancelledAt(now);
            reservationRepo.save(w);
        }

        return new BoardingScanResponse(
                target.getId(),
                action,
                target.getTicketCode(),
                student.getStudentId(),
                student.getFullName(),
                target.getStatus().name(),
                paymentMode,
                0,
                paymentMessage
        );
    }

    @Transactional
    public DepartStopResponse cutoffStop(User coordinator, UUID tripId, Integer stopOrderReq) {
        Instant now = Instant.now();
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến đã xuất bến hoặc bị hủy");
        }

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        int totalStops = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        int lastBoardingStop = Math.max(1, totalStops - 1);
        int targetStop = stopOrderReq != null ? stopOrderReq : trip.getCurrentBoardingStopOrder();
        if (targetStop < 1 || targetStop > lastBoardingStop) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Thứ tự trạm không hợp lệ (1.." + lastBoardingStop + ")");
        }

        int[] counts = applyStopCutoff(trip, targetStop, now);

        AuditLog log = new AuditLog();
        log.setActor(coordinator);
        log.setEntityType("trip");
        log.setEntityId(tripId);
        log.setAction("CUTOFF_STOP");
        log.setReason("Chốt vắng mặt trạm " + targetStop + "/" + totalStops);
        log.setNewData(Map.of(
                "stopOrder", targetStop,
                "tripStatus", trip.getStatus().name(),
                "noShowCount", counts[0],
                "expiredCount", counts[1]
        ));
        auditLogRepo.save(log);

        return new DepartStopResponse(
                trip.getStatus().name(),
                targetStop,
                targetStop,
                totalStops,
                counts[0],
                counts[1]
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
        if (departedStop < trip.getCurrentBoardingStopOrder()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Xe đã rời trạm " + departedStop + " trước đó");
        }

        int[] counts = applyStopCutoff(trip, departedStop, now);
        int noShowCount = counts[0];
        int expiredCount = counts[1];
        boolean isFinalBoardingStop = departedStop >= lastBoardingStop;

        int nextStop = Math.min(totalStops, departedStop + 1);
        trip.setCurrentBoardingStopOrder(nextStop);
        if (isFinalBoardingStop) {
            int[] finalized = finalizeUnboardedReservations(trip, now);
            noShowCount += finalized[0];
            expiredCount += finalized[1];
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

    private int[] applyStopCutoff(Trip trip, int stopOrder, Instant now) {
        List<Reservation> all = reservationRepo.findAllByTripIdWithUser(trip.getId());
        int noShowCount = 0;
        int expiredCount = 0;
        for (Reservation r : all) {
            if (r.getBoardingStopOrder() <= stopOrder) {
                if (r.getStatus() == ReservationStatus.CONFIRMED) {
                    r.setStatus(ReservationStatus.NO_SHOW);
                    r.setNoShowAt(now);
                    reservationRepo.save(r);
                    if (r.getUser() != null) {
                        User student = userRepo.findByIdForUpdate(r.getUser().getId()).orElse(r.getUser());
                        applyStrike(student, trip, now);
                    }
                    noShowCount++;
                } else if (r.getStatus() == ReservationStatus.WAITLISTED
                        || r.getStatus() == ReservationStatus.PENDING_PAYMENT) {
                    r.setStatus(ReservationStatus.EXPIRED);
                    reservationRepo.save(r);
                    expiredCount++;
                }
            }
        }
        return new int[]{noShowCount, expiredCount};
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

        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        int totalStops = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        trip.setCurrentBoardingStopOrder(totalStops);
        trip.setStatus(TripStatus.DEPARTED);
        tripRepo.save(trip);

        int[] finalized = finalizeUnboardedReservations(trip, now);
        int noShowCount = finalized[0];
        int expiredCount = finalized[1];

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

    @Transactional
    public boolean completeTripFromTelemetry(UUID tripId, Instant now) {
        Trip trip = tripRepo.findByIdForUpdate(tripId).orElse(null);
        if (trip == null || trip.getStatus() != TripStatus.OPEN) {
            return false;
        }
        boolean started = trip.getBoardingOpenedAt() != null
                || (trip.getDepartureTime() != null && !now.isBefore(trip.getDepartureTime()));
        if (!started) {
            return false;
        }
        List<RouteStop> stops = trip.getRoute() != null
                ? routeStopRepo.findByRouteIdOrderByStopOrderAsc(trip.getRoute().getId())
                : List.of();
        int totalStops = stops.isEmpty() ? 2 : stops.getLast().getStopOrder();
        trip.setCurrentBoardingStopOrder(totalStops);
        trip.setStatus(TripStatus.DEPARTED);
        tripRepo.save(trip);
        finalizeUnboardedReservations(trip, now);
        return true;
    }

    private int[] finalizeUnboardedReservations(Trip trip, Instant now) {
        List<Reservation> all = reservationRepo.findAllByTripIdWithUser(trip.getId());
        int noShowCount = 0;
        int expiredCount = 0;

        for (Reservation r : all) {
            if (r.getStatus() == ReservationStatus.CONFIRMED) {
                r.setStatus(ReservationStatus.NO_SHOW);
                r.setNoShowAt(now);
                reservationRepo.save(r);
                if (r.getUser() != null) {
                    User student = userRepo.findByIdForUpdate(r.getUser().getId()).orElse(r.getUser());
                    applyStrike(student, trip, now);
                }
                noShowCount++;
            } else if (r.getStatus() == ReservationStatus.WAITLISTED
                    || r.getStatus() == ReservationStatus.PENDING_PAYMENT) {
                r.setStatus(ReservationStatus.EXPIRED);
                reservationRepo.save(r);
                expiredCount++;
            }
        }
        return new int[]{noShowCount, expiredCount};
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

    private int resolveStopOffset(List<RouteStop> stops, int stopOrder, int defaultMins) {
        for (RouteStop rs : stops) {
            if (rs.getStopOrder() == stopOrder) {
                return rs.getEstimatedOffsetMins();
            }
        }
        return defaultMins;
    }

    private RosterTripSummary toTripSummary(Trip trip, List<RosterStopItem> stops, int currentStop) {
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
                currentStop,
                stops
        );
    }

    private String resolveStudentId(Reservation r) {
        return r.getUser() != null ? r.getUser().getStudentId() : r.getGuestStudentId();
    }

    private String resolveFullName(Reservation r) {
        return r.getUser() != null
                ? r.getUser().getFullName()
                : "Khách vãng lai (" + r.getGuestStudentId() + ")";
    }

    private RosterConfirmedItem toConfirmedItem(Reservation r, Map<Integer, String> stopNamesByOrder) {
        String bName = r.getBoardingLocation() != null
                ? r.getBoardingLocation().getName()
                : stopNamesByOrder.get(r.getBoardingStopOrder());
        String aName = r.getAlightingLocation() != null
                ? r.getAlightingLocation().getName()
                : stopNamesByOrder.get(r.getAlightingStopOrder());
        return new RosterConfirmedItem(
                r.getId(),
                resolveStudentId(r),
                resolveFullName(r),
                r.getTicketCode(),
                r.getStatus().name(),
                r.getEntryType().name(),
                r.getBoardedAt(),
                r.getBoardingStopOrder(),
                r.getAlightingStopOrder(),
                bName,
                aName
        );
    }
}
