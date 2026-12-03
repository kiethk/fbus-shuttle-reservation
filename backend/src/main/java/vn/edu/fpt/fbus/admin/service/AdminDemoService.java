package vn.edu.fpt.fbus.admin.service;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.fpt.fbus.admin.entity.AuditLog;
import vn.edu.fpt.fbus.admin.repository.AuditLogRepository;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.reservation.entity.Reservation;
import vn.edu.fpt.fbus.reservation.enums.EntryType;
import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;
import vn.edu.fpt.fbus.reservation.repository.ReservationRepository;
import vn.edu.fpt.fbus.trip.entity.Route;
import vn.edu.fpt.fbus.trip.entity.RouteStop;
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.entity.Vehicle;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.RouteRepository;
import vn.edu.fpt.fbus.trip.repository.RouteStopRepository;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.trip.repository.VehicleRepository;
import vn.edu.fpt.fbus.trip.service.VehicleScheduleService;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.enums.UserRole;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class AdminDemoService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter HHMM_FMT =
            DateTimeFormatter.ofPattern("HH:mm").withZone(VN_ZONE);

    private static final String[] DEMO_NAMES = {
            "Nguyễn Minh Anh", "Trần Quốc Bảo", "Lê Thị Cẩm Tú", "Phạm Hoàng Dũng",
            "Võ Ngọc Hà", "Đặng Tuấn Kiệt", "Bùi Khánh Linh", "Huỳnh Gia Minh",
            "Đỗ Thanh Ngân", "Ngô Đức Phát", "Dương Thảo Quyên", "Lý Trung Sơn"
    };

    private final TripRepository tripRepo;
    private final RouteRepository routeRepo;
    private final RouteStopRepository routeStopRepo;
    private final VehicleRepository vehicleRepo;
    private final UserRepository userRepo;
    private final ReservationRepository reservationRepo;
    private final AuditLogRepository auditLogRepo;
    private final PasswordEncoder passwordEncoder;
    private final VehicleScheduleService vehicleScheduleService;

    @PersistenceContext
    private EntityManager entityManager;

    public AdminDemoService(
            TripRepository tripRepo,
            RouteRepository routeRepo,
            RouteStopRepository routeStopRepo,
            VehicleRepository vehicleRepo,
            UserRepository userRepo,
            ReservationRepository reservationRepo,
            AuditLogRepository auditLogRepo,
            PasswordEncoder passwordEncoder,
            VehicleScheduleService vehicleScheduleService) {
        this.tripRepo = tripRepo;
        this.routeRepo = routeRepo;
        this.routeStopRepo = routeStopRepo;
        this.vehicleRepo = vehicleRepo;
        this.userRepo = userRepo;
        this.reservationRepo = reservationRepo;
        this.auditLogRepo = auditLogRepo;
        this.passwordEncoder = passwordEncoder;
        this.vehicleScheduleService = vehicleScheduleService;
    }

    @Transactional
    public Map<String, Object> prepareDemoWindow(User admin) {
        Instant now = Instant.now();
        Instant demoDeparture = now.truncatedTo(ChronoUnit.MINUTES).plus(Duration.ofMinutes(5));

        // 1. Close stale past OPEN trips older than 60 mins
        List<Trip> staleTrips = tripRepo.findByStatusAndDepartureBetween(
                TripStatus.OPEN,
                now.minus(Duration.ofDays(14)),
                now.minus(Duration.ofMinutes(60))
        );
        for (Trip stale : staleTrips) {
            List<Reservation> waiting = reservationRepo.findByTripIdAndStatusIn(
                    stale.getId(), List.of(ReservationStatus.WAITLISTED));
            for (Reservation r : waiting) {
                r.setStatus(ReservationStatus.EXPIRED);
                reservationRepo.save(r);
            }
            stale.setStatus(TripStatus.DEPARTED);
            tripRepo.save(stale);
        }

        List<User> demoStudents = ensureDemoStudents();

        Trip fb04Trip = prepareRouteDemoTrip("FB-04-IN", List.of("17", "19", "20"), demoDeparture, demoStudents, true);
        Trip fb01Trip = prepareRouteDemoTrip("FB-01-IN", List.of("01", "20", "19"), demoDeparture, demoStudents, false);

        List<String> sampleTickets = reservationRepo
                .findByTripIdAndStatusIn(fb04Trip.getId(), List.of(ReservationStatus.CONFIRMED))
                .stream()
                .limit(3)
                .map(r -> r.getUser().getStudentId() + " (" + r.getTicketCode() + ")")
                .toList();

        AuditLog log = new AuditLog();
        log.setActor(admin);
        log.setEntityType("trip");
        log.setEntityId(fb04Trip.getId());
        log.setAction("PREPARE_DEMO");
        log.setReason("Khởi tạo chuyến demo tức thời (+5 phút) phục vụ trình diễn");
        Map<String, Object> auditData = new LinkedHashMap<>();
        auditData.put("fb04TripId", fb04Trip.getId().toString());
        auditData.put("fb04Vehicle", fb04Trip.getVehicleCode());
        auditData.put("fb04Departure", HHMM_FMT.format(fb04Trip.getDepartureTime()));
        if (fb01Trip != null) {
            auditData.put("fb01TripId", fb01Trip.getId().toString());
            auditData.put("fb01Vehicle", fb01Trip.getVehicleCode());
        }
        auditData.put("closedStaleTrips", staleTrips.size());
        log.setNewData(auditData);
        auditLogRepo.save(log);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("closedStaleTrips", staleTrips.size());
        resp.put("fb04TripId", fb04Trip.getId());
        resp.put("fb04VehicleCode", fb04Trip.getVehicleCode());
        resp.put("fb04Departure", HHMM_FMT.format(fb04Trip.getDepartureTime()));
        resp.put("fb01TripId", fb01Trip != null ? fb01Trip.getId() : null);
        resp.put("fb01VehicleCode", fb01Trip != null ? fb01Trip.getVehicleCode() : null);
        resp.put("sampleTickets", sampleTickets);
        resp.put("message", "Sẵn sàng demo: Xe " + fb04Trip.getVehicleCode()
                + " (FB-04-IN) chạy lúc " + HHMM_FMT.format(fb04Trip.getDepartureTime())
                + (sampleTickets.isEmpty() ? "" : " | Vé quét thử: " + String.join(", ", sampleTickets)));
        return resp;
    }

    private Trip prepareRouteDemoTrip(
            String routeCode,
            List<String> preferredVehicleCodes,
            Instant demoDeparture,
            List<User> demoStudents,
            boolean required) {
        Route route = routeRepo.findByCode(routeCode).orElse(null);
        if (route == null) {
            if (required) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Không tìm thấy tuyến " + routeCode);
            }
            return null;
        }
        List<RouteStop> stops = routeStopRepo.findByRouteIdOrderByStopOrderAsc(route.getId());
        if (stops.size() < 2) {
            if (required) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Tuyến " + routeCode + " chưa đủ trạm dừng");
            }
            return null;
        }

        Instant now = Instant.now();
        List<Trip> upcomingSameRoute = tripRepo.findTripsInWindowByStatuses(
                List.of(TripStatus.OPEN),
                now.minus(Duration.ofMinutes(30)),
                now.plus(Duration.ofMinutes(30))
        ).stream()
                .filter(t -> t.getRoute() != null && routeCode.equals(t.getRoute().getCode()))
                .toList();

        if (!upcomingSameRoute.isEmpty()) {
            cancelTripsCleanly(upcomingSameRoute, now);
        }

        Vehicle chosen = null;
        for (String code : preferredVehicleCodes) {
            Vehicle candidate = vehicleRepo.findByVehicleCode(code).orElse(null);
            if (candidate != null && candidate.isActive()
                    && vehicleScheduleService.isVehicleFreeAt(candidate, demoDeparture, route, null)) {
                chosen = candidate;
                break;
            }
        }
        if (chosen == null) {
            chosen = vehicleScheduleService
                    .findBestAvailableVehicle(demoDeparture, route, 16, true)
                    .orElse(null);
        }
        if (chosen == null) {
            if (required) {
                throw new ApiException(HttpStatus.CONFLICT, "Không còn xe trống để khởi tạo chuyến demo lúc này");
            }
            return null;
        }

        Trip trip = new Trip();
        trip.setOrigin(stops.getFirst().getLocation());
        trip.setDestination(stops.getLast().getLocation());
        trip.setRoute(route);
        trip.setVehicle(chosen);
        trip.setVehicleCode(chosen.getVehicleCode());
        trip.setDepartureTime(demoDeparture);
        trip.setCapacity(chosen.getCapacity());
        trip.setStatus(TripStatus.OPEN);
        trip.setCurrentBoardingStopOrder(1);
        trip.setWaitlistSeqCounter(2);
        trip = tripRepo.save(trip);

        long existingCount = reservationRepo.countByTripIdAndStatusIn(
                trip.getId(),
                List.of(ReservationStatus.CONFIRMED, ReservationStatus.BOARDED, ReservationStatus.WAITLISTED)
        );
        if (existingCount == 0) {
            seedReservationsForTrip(trip, stops, demoStudents, "FB-04-IN".equals(routeCode), now);
        }
        return trip;
    }

    private void cancelTripsCleanly(List<Trip> oldTrips, Instant now) {
        for (Trip old : oldTrips) {
            List<Reservation> activeRes = reservationRepo.findByTripIdAndStatusIn(
                    old.getId(),
                    List.of(
                            ReservationStatus.CONFIRMED,
                            ReservationStatus.WAITLISTED,
                            ReservationStatus.PENDING_PAYMENT,
                            ReservationStatus.BOARDED
                    )
            );
            for (Reservation r : activeRes) {
                r.setStatus(ReservationStatus.CANCELLED);
                r.setCancelledAt(now);
                reservationRepo.save(r);
            }
            old.setStatus(TripStatus.CANCELLED);
            tripRepo.save(old);
        }
        entityManager.flush();
    }

    private void seedReservationsForTrip(
            Trip trip,
            List<RouteStop> stops,
            List<User> students,
            boolean seedBoarded,
            Instant now) {
        int maxStop = stops.getLast().getStopOrder();
        int boardedEnd = seedBoarded ? Math.min(4, students.size()) : 0;
        int confirmedEnd = Math.min(10, students.size());

        for (int i = 0; i < boardedEnd; i++) {
            Reservation r = new Reservation();
            r.setTrip(trip);
            r.setUser(students.get(i));
            r.setTicketCode(nextDemoTicketCode());
            r.setStatus(ReservationStatus.BOARDED);
            r.setEntryType(EntryType.BOOKED);
            r.setBookingType("PASS");
            r.setPaidAmount(0);
            r.setBoardedAt(now.minus(Duration.ofMinutes(4 - i)));
            r.setBoardingStopOrder(1);
            r.setAlightingStopOrder(maxStop);
            reservationRepo.save(r);
        }

        for (int i = boardedEnd; i < confirmedEnd; i++) {
            int boardOrder = maxStop > 2 ? ((i - boardedEnd) % (maxStop - 1)) + 1 : 1;
            Reservation r = new Reservation();
            r.setTrip(trip);
            r.setUser(students.get(i));
            r.setTicketCode(nextDemoTicketCode());
            r.setStatus(ReservationStatus.CONFIRMED);
            r.setEntryType(EntryType.BOOKED);
            r.setBookingType(i % 2 == 0 ? "PASS" : "SINGLE_TRIP");
            r.setPaidAmount(i % 2 == 0 ? 0 : 7000);
            r.setBoardingStopOrder(boardOrder);
            r.setAlightingStopOrder(maxStop);
            reservationRepo.save(r);
        }

        for (int i = 10; i < Math.min(12, students.size()); i++) {
            Reservation r = new Reservation();
            r.setTrip(trip);
            r.setUser(students.get(i));
            r.setTicketCode(nextDemoTicketCode());
            r.setStatus(ReservationStatus.WAITLISTED);
            r.setEntryType(EntryType.BOOKED);
            r.setBookingType("PASS");
            r.setPaidAmount(0);
            r.setWaitlistSeq(i - 9);
            r.setBoardingStopOrder(1);
            r.setAlightingStopOrder(maxStop);
            reservationRepo.save(r);
        }
    }

    private String nextDemoTicketCode() {
        return "DM-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
    }

    private List<User> ensureDemoStudents() {
        List<User> result = new ArrayList<>();
        String defaultHash = null;
        for (int i = 1; i <= 12; i++) {
            String suffix = String.format("%02d", i);
            String email = "demo.sv" + suffix + "@fpt.edu.vn";
            User existing = userRepo.findByEmailIgnoreCase(email).orElse(null);
            if (existing != null) {
                result.add(existing);
                continue;
            }
            if (defaultHash == null) {
                defaultHash = passwordEncoder.encode("Demo@123");
            }
            User u = new User();
            u.setEmail(email);
            u.setFullName(DEMO_NAMES[i - 1]);
            u.setStudentId("SE1801" + suffix);
            u.setPasswordHash(defaultHash);
            u.setRole(UserRole.STUDENT);
            u.setEmailVerified(true);
            u.setActive(true);
            u.setWalletBalance(50_000);
            result.add(userRepo.save(u));
        }
        return result;
    }
}
