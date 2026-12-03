package vn.edu.fpt.fbus.trip.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.admin.entity.AuditLog;
import vn.edu.fpt.fbus.admin.repository.AuditLogRepository;
import vn.edu.fpt.fbus.admin.service.SystemConfigService;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.notification.service.NotificationService;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.reservation.service.ReservationService;
import vn.edu.fpt.fbus.trip.dto.CancelTripRequest;
import vn.edu.fpt.fbus.trip.dto.CreateTripRequest;
import vn.edu.fpt.fbus.trip.dto.LocationSummary;
import vn.edu.fpt.fbus.trip.dto.TripListItem;
import vn.edu.fpt.fbus.trip.dto.TripMyReservationSummary;
import vn.edu.fpt.fbus.trip.dto.TripResponse;
import vn.edu.fpt.fbus.trip.dto.UpdateTripRequest;
import vn.edu.fpt.fbus.trip.entity.Location;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.entity.Vehicle;
import vn.edu.fpt.fbus.trip.enums.LocationKind;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.LocationRepository;
import vn.edu.fpt.fbus.trip.repository.RouteRepository;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.trip.repository.VehicleRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class TripService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm dd/MM").withZone(VN_ZONE);
    private static final List<ReservationStatus> OCCUPIED_STATUSES =
            List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.BOARDED);
    private static final List<ReservationStatus> ACTIVE_STATUSES =
            List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED, ReservationStatus.BOARDED);

    private final TripRepository tripRepo;
    private final LocationRepository locationRepo;
    private final RouteRepository routeRepo;
    private final RouteStopRepository routeStopRepo;
    private final VehicleRepository vehicleRepo;
    private final ReservationRepository reservationRepo;
    private final ReservationService reservationService;
    private final UserRepository userRepo;
    private final AuditLogRepository auditLogRepo;
    private final NotificationService notificationService;
    private final SystemConfigService configService;
    private final CoordinatorAuthorizationService coordinatorAuthService;
    private final VehicleScheduleService vehicleScheduleService;

    public TripService(
            TripRepository tripRepo,
            LocationRepository locationRepo,
            RouteRepository routeRepo,
            RouteStopRepository routeStopRepo,
            VehicleRepository vehicleRepo,
            ReservationRepository reservationRepo,
            ReservationService reservationService,
            UserRepository userRepo,
            AuditLogRepository auditLogRepo,
            NotificationService notificationService,
            SystemConfigService configService,
            CoordinatorAuthorizationService coordinatorAuthService,
            VehicleScheduleService vehicleScheduleService) {
        this.tripRepo = tripRepo;
        this.locationRepo = locationRepo;
        this.routeRepo = routeRepo;
        this.routeStopRepo = routeStopRepo;
        this.vehicleRepo = vehicleRepo;
        this.reservationRepo = reservationRepo;
        this.reservationService = reservationService;
        this.userRepo = userRepo;
        this.auditLogRepo = auditLogRepo;
        this.notificationService = notificationService;
        this.configService = configService;
        this.coordinatorAuthService = coordinatorAuthService;
        this.vehicleScheduleService = vehicleScheduleService;
    }

    @Transactional(readOnly = true)
    public List<LocationSummary> listActiveLocations() {
        return locationRepo.findAllByActiveTrueOrderByNameAsc().stream()
                .map(this::toLocationSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<TripListItem> listTrips(User user, LocalDate date, UUID originId) {
        LocalDate targetDate = date != null ? date : LocalDate.now(VN_ZONE);
        Instant start = targetDate.atStartOfDay(VN_ZONE).toInstant();
        Instant end = targetDate.plusDays(1).atStartOfDay(VN_ZONE).toInstant();

        List<Trip> trips = tripRepo.findByDepartureRangeAndOrigin(start, end, originId);

        Map<UUID, Reservation> myByTrip = new HashMap<>();
        Map<UUID, Integer> waitlistPosMap = new HashMap<>();
        if (user != null) {
            for (Reservation r : reservationRepo.findMyReservations(user.getId(), ACTIVE_STATUSES)) {
                myByTrip.putIfAbsent(r.getTrip().getId(), r);
            }
            for (Object[] row : reservationRepo.findDynamicWaitlistPositions(user.getId())) {
                waitlistPosMap.put((UUID) row[0], ((Number) row[1]).intValue());
            }
        }

        Map<UUID, Integer> routeDurationCache = new HashMap<>();
        return trips.stream().map(t -> {
            long confirmedCount = vn.edu.fpt.fbus.reservation.service.SegmentOccupancyHelper.maxOccupiedOverall(
                    reservationRepo.findByTripIdAndStatusIn(t.getId(), OCCUPIED_STATUSES));
            long waitlistCount = reservationRepo.countByTripIdAndStatusIn(t.getId(), List.of(ReservationStatus.WAITLISTED));
            long availableSeats = Math.max(0, t.getCapacity() - confirmedCount);

            int durationMins = 30;
            if (t.getRoute() != null) {
                durationMins = routeDurationCache.computeIfAbsent(t.getRoute().getId(), rid -> {
                    List<RouteStop> stops = routeStopRepo.findByRouteIdOrderByStopOrderAsc(rid);
                    return stops.isEmpty() ? 30 : Math.max(15, stops.getLast().getEstimatedOffsetMins());
                });
            }
            Instant estimatedArrivalTime = t.getDepartureTime().plus(Duration.ofMinutes(durationMins));

            Reservation myRes = myByTrip.get(t.getId());
            TripMyReservationSummary mySummary = null;
            if (myRes != null) {
                Integer pos = myRes.getStatus() == ReservationStatus.WAITLISTED
                        ? waitlistPosMap.get(myRes.getId())
                        : null;
                mySummary = new TripMyReservationSummary(
                        myRes.getId(),
                        myRes.getStatus().name(),
                        myRes.getTicketCode(),
                        pos
                );
            }

            return new TripListItem(
                    t.getId(),
                    toLocationSummary(t.getOrigin()),
                    toLocationSummary(t.getDestination()),
                    t.getDepartureTime(),
                    t.getCapacity(),
                    confirmedCount,
                    availableSeats,
                    waitlistCount,
                    t.getStatus().name(),
                    mySummary,
                    t.isBackup(),
                    t.getParentTrip() != null ? t.getParentTrip().getId() : null,
                    estimatedArrivalTime
            );
        }).toList();
    }

    @Transactional
    public TripResponse createTrip(User coordinator, CreateTripRequest req) {
        Instant now = Instant.now();
        if (!req.departureTime().isAfter(now)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Giờ khởi hành phải ở tương lai");
        }

        Route route = null;
        Location origin;
        Location dest;

        if (req.routeId() != null) {
            route = routeRepo.findById(req.routeId())
                    .filter(Route::isActive)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Tuyến xe không tồn tại hoặc đã ẩn"));
            List<RouteStop> stops = routeStopRepo.findByRouteIdOrderByStopOrderAsc(route.getId());
            if (stops.size() < 2) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Tuyến xe chưa có đủ trạm dừng");
            }
            origin = stops.getFirst().getLocation();
            dest = stops.getLast().getLocation();
        } else {
            if (req.originId() == null || req.destinationId() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng chọn tuyến xe hoặc điểm đón/đến");
            }
            if (req.originId().equals(req.destinationId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Điểm đón và điểm đến không được trùng nhau");
            }
            origin = locationRepo.findById(req.originId())
                    .filter(Location::isActive)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Điểm đón không tồn tại hoặc đã ẩn"));
            dest = locationRepo.findById(req.destinationId())
                    .filter(Location::isActive)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Điểm đến không tồn tại hoặc đã ẩn"));
        }

        Vehicle vehicle;
        if (req.vehicleId() != null) {
            coordinatorAuthService.assertCanManageVehicle(coordinator, req.vehicleId());
            vehicle = vehicleRepo.findById(req.vehicleId())
                    .filter(Vehicle::isActive)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Xe không tồn tại hoặc đã ngừng hoạt động"));
            vehicleScheduleService.assertNoVehicleConflict(vehicle, req.departureTime(), route, null);
        } else {
            int minCap = req.capacity() != null ? req.capacity() : 16;
            vehicle = vehicleScheduleService.findBestAvailableVehicle(req.departureTime(), route, minCap, false)
                    .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT,
                            "Không còn xe nào trống trong khung giờ này. Vui lòng chọn giờ khác."));
            coordinatorAuthService.assertCanManageVehicle(coordinator, vehicle.getId());
        }

        int resolvedCapacity = req.capacity() != null ? req.capacity() : vehicle.getCapacity();
        if (resolvedCapacity > vehicle.getCapacity()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Sức chứa chuyến (" + resolvedCapacity + ") không được vượt quá sức chứa vật lý của Xe "
                            + vehicle.getVehicleCode() + " (" + vehicle.getCapacity() + " chỗ)");
        }

        Trip trip = new Trip();
        trip.setOrigin(origin);
        trip.setDestination(dest);
        trip.setRoute(route);
        trip.setVehicle(vehicle);
        trip.setVehicleCode(vehicle != null ? vehicle.getVehicleCode() : "01");
        trip.setDepartureTime(req.departureTime());
        trip.setCapacity(resolvedCapacity);
        trip.setStatus(TripStatus.OPEN);
        trip = tripRepo.save(trip);

        saveAuditLog(coordinator, trip.getId(), "CREATE", "Mở chuyến mới", null, Map.of(
                "origin", origin.getName(),
                "destination", dest.getName(),
                "routeCode", route != null ? route.getCode() : "LEGACY",
                "vehicleCode", trip.getVehicleCode(),
                "departureTime", trip.getDepartureTime().toString(),
                "capacity", trip.getCapacity()
        ));

        return toTripResponse(trip);
    }

    @Transactional
    public TripResponse updateTrip(User coordinator, UUID tripId, UpdateTripRequest req) {
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        coordinatorAuthService.assertCanManageTrip(coordinator, trip);
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chỉ có thể sửa chuyến đang ở trạng thái OPEN");
        }

        Instant now = Instant.now();
        long boardedCount = reservationRepo.countByTripIdAndStatusIn(tripId, List.of(ReservationStatus.BOARDED));
        long occupiedCount = vn.edu.fpt.fbus.reservation.service.SegmentOccupancyHelper.maxOccupiedOverall(
                reservationRepo.findByTripIdAndStatusIn(tripId, OCCUPIED_STATUSES));

        Map<String, Object> oldData = new LinkedHashMap<>();
        oldData.put("originId", trip.getOrigin().getId().toString());
        oldData.put("destinationId", trip.getDestination().getId().toString());
        oldData.put("departureTime", trip.getDepartureTime().toString());
        oldData.put("capacity", trip.getCapacity());
        oldData.put("vehicleCode", trip.getVehicleCode());

        if (boardedCount > 0) {
            if ((req.originId() != null && !req.originId().equals(trip.getOrigin().getId()))
                    || (req.destinationId() != null && !req.destinationId().equals(trip.getDestination().getId()))
                    || (req.capacity() != null && req.capacity() != trip.getCapacity())) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Chuyến đã có sinh viên lên xe (BOARDED), không thể sửa điểm đón/đến hoặc sức chứa");
            }
        }

        if (req.originId() != null && !req.originId().equals(trip.getOrigin().getId())) {
            Location origin = locationRepo.findById(req.originId())
                    .filter(Location::isActive)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Điểm đón không hợp lệ"));
            trip.setOrigin(origin);
        }
        if (req.destinationId() != null && !req.destinationId().equals(trip.getDestination().getId())) {
            Location dest = locationRepo.findById(req.destinationId())
                    .filter(Location::isActive)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Điểm đến không hợp lệ"));
            trip.setDestination(dest);
        }
        if (trip.getOrigin().getId().equals(trip.getDestination().getId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Điểm đón và điểm đến không được trùng nhau");
        }

        boolean timeChanged = false;
        if (req.departureTime() != null && !req.departureTime().equals(trip.getDepartureTime())) {
            if (!req.departureTime().isAfter(now)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Giờ khởi hành mới phải ở tương lai");
            }
            trip.setDepartureTime(req.departureTime());
            timeChanged = true;
        }

        int oldCapacity = trip.getCapacity();
        Integer targetCapacity = req.capacity();
        boolean vehicleChanged = false;

        if (req.vehicleId() != null
                && (trip.getVehicle() == null || !req.vehicleId().equals(trip.getVehicle().getId()))) {
            Vehicle newVehicle = vehicleRepo.findById(req.vehicleId())
                    .filter(Vehicle::isActive)
                    .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Xe không tồn tại hoặc đã ngừng hoạt động"));
            int vehicleCap = newVehicle.getCapacity();
            if (vehicleCap < occupiedCount) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Xe " + newVehicle.getVehicleCode() + " chỉ có " + vehicleCap
                                + " chỗ, nhỏ hơn số vé đã xác nhận (" + occupiedCount + ")");
            }
            trip.setVehicle(newVehicle);
            trip.setVehicleCode(newVehicle.getVehicleCode());
            vehicleChanged = true;
            if (targetCapacity == null || targetCapacity == oldCapacity) {
                targetCapacity = vehicleCap;
            }
        }

        if ((timeChanged || vehicleChanged) && trip.getVehicle() != null) {
            vehicleScheduleService.assertNoVehicleConflict(
                    trip.getVehicle(),
                    trip.getDepartureTime(),
                    trip.getRoute(),
                    trip.getId()
            );
        }

        if (targetCapacity != null && targetCapacity != oldCapacity) {
            if (targetCapacity < occupiedCount) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Đã có " + occupiedCount + " vé xác nhận/lên xe, không thể giảm sức chứa xuống dưới " + occupiedCount);
            }
            Vehicle activeVehicle = trip.getVehicle();
            if (activeVehicle != null && targetCapacity > activeVehicle.getCapacity()) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Sức chứa chuyến (" + targetCapacity + ") không được vượt quá sức chứa của Xe "
                                + activeVehicle.getVehicleCode() + " (" + activeVehicle.getCapacity() + " chỗ)");
            }
            trip.setCapacity(targetCapacity);
        }

        trip = tripRepo.save(trip);

        // Auto-promote eligible waitlisted riders if capacity increased before Boarding window
        int delta = trip.getCapacity() - oldCapacity;
        if (delta > 0 && trip.getBoardingOpenedAt() == null) {
            reservationService.promoteEligibleWaitlistForTrip(trip, now);
        }

        Map<String, Object> newData = new LinkedHashMap<>();
        newData.put("originId", trip.getOrigin().getId().toString());
        newData.put("destinationId", trip.getDestination().getId().toString());
        newData.put("departureTime", trip.getDepartureTime().toString());
        newData.put("capacity", trip.getCapacity());
        newData.put("vehicleCode", trip.getVehicleCode());

        saveAuditLog(coordinator, tripId, "UPDATE", req.reason().trim(), oldData, newData);

        if (timeChanged) {
            notifyScheduleChange(trip, req.reason().trim());
        }

        return toTripResponse(trip);
    }

    @Transactional
    public TripResponse cancelTrip(User coordinator, UUID tripId, CancelTripRequest req) {
        Trip trip = tripRepo.findByIdForUpdate(tripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        coordinatorAuthService.assertCanManageTrip(coordinator, trip);
        if (trip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chỉ có thể hủy chuyến đang ở trạng thái OPEN");
        }

        Instant now = Instant.now();
        List<Reservation> activeReservations = reservationRepo.findByTripIdAndStatusInWithUser(
                tripId, List.of(ReservationStatus.PENDING_PAYMENT, ReservationStatus.CONFIRMED, ReservationStatus.WAITLISTED));

        for (Reservation r : activeReservations) {
            r.setStatus(ReservationStatus.CANCELLED);
            r.setCancelledAt(now);
            reservationRepo.save(r);

            User student = r.getUser();
            String refundNote = "";
            if (r.getPaidAmount() > 0) {
                User lockedUser = userRepo.findByIdForUpdate(student.getId()).orElse(student);
                lockedUser.setWalletBalance(lockedUser.getWalletBalance() + r.getPaidAmount());
                userRepo.save(lockedUser);
                refundNote = " Tiền vé (" + r.getPaidAmount() + "đ) đã được hoàn vào Ví F-BUS.";
            }

            notificationService.createAndSendEmail(
                    student, trip, "TRIP_CANCELLED",
                    "Chuyến xe " + TIME_FMT.format(trip.getDepartureTime()) + " đã bị hủy",
                    "Chuyến " + trip.getOrigin().getName() + " → " + trip.getDestination().getName()
                            + " đã bị hủy (không tính Strike). Lý do: " + req.reason().trim() + "." + refundNote
            );
        }

        trip.setStatus(TripStatus.CANCELLED);
        trip.setCancelReason(req.reason().trim());
        trip = tripRepo.save(trip);

        saveAuditLog(coordinator, tripId, "CANCEL", req.reason().trim(),
                Map.of("status", "OPEN"),
                Map.of("status", "CANCELLED", "affectedReservations", activeReservations.size()));

        return toTripResponse(trip);
    }

    public TripResponse toTripResponse(Trip trip) {
        long confirmedCount = reservationRepo.countByTripIdAndStatusIn(trip.getId(), OCCUPIED_STATUSES);
        long waitlistCount = reservationRepo.countByTripIdAndStatusIn(trip.getId(), List.of(ReservationStatus.WAITLISTED));
        long availableSeats = Math.max(0, trip.getCapacity() - confirmedCount);
        return new TripResponse(
                trip.getId(),
                toLocationSummary(trip.getOrigin()),
                toLocationSummary(trip.getDestination()),
                trip.getDepartureTime(),
                trip.getCapacity(),
                confirmedCount,
                availableSeats,
                waitlistCount,
                trip.getStatus().name(),
                trip.getBoardingOpenedAt(),
                trip.isBackup(),
                trip.getParentTrip() != null ? trip.getParentTrip().getId() : null
        );
    }

    private LocationSummary toLocationSummary(Location loc) {
        return new LocationSummary(
                loc.getId(),
                loc.getName(),
                loc.getKind().name(),
                loc.getAddressNote(),
                loc.getMapsUrl()
        );
    }

    private void notifyScheduleChange(Trip trip, String reason) {
        int overlapMins = configService.getInt("overlap_window_mins", 60);
        Instant windowStart = trip.getDepartureTime().minus(Duration.ofMinutes(overlapMins - 1L));
        Instant windowEnd = trip.getDepartureTime().plus(Duration.ofMinutes(overlapMins - 1L));

        List<Reservation> active = reservationRepo.findByTripIdAndStatusInWithUser(trip.getId(), ACTIVE_STATUSES);
        for (Reservation r : active) {
            User student = r.getUser();
            List<Reservation> overlaps = reservationRepo.findUserReservationsInWindow(
                            student.getId(), ACTIVE_STATUSES, windowStart, windowEnd)
                    .stream()
                    .filter(other -> !other.getTrip().getId().equals(trip.getId()))
                    .toList();

            String overlapWarning = overlaps.isEmpty() ? ""
                    : " CẢNH BÁO: Giờ mới bị trùng lịch (< " + overlapMins + " phút) với chuyến "
                    + TIME_FMT.format(overlaps.getFirst().getTrip().getDepartureTime())
                    + " bạn đã đặt, vui lòng kiểm tra lại vé.";

            notificationService.createAndSendEmail(
                    student, trip, "SCHEDULE_CHANGE",
                    "Thay đổi giờ khởi hành chuyến " + trip.getOrigin().getName(),
                    "Chuyến của bạn được đổi sang " + TIME_FMT.format(trip.getDepartureTime())
                            + ". Lý do: " + reason + "." + overlapWarning
            );
        }
    }

    private void saveAuditLog(User actor, UUID entityId, String action, String reason,
                              Map<String, Object> oldData, Map<String, Object> newData) {
        AuditLog log = new AuditLog();
        log.setActor(actor);
        log.setEntityType("trip");
        log.setEntityId(entityId);
        log.setAction(action);
        log.setReason(reason);
        log.setOldData(oldData);
        log.setNewData(newData);
        auditLogRepo.save(log);
    }
}
