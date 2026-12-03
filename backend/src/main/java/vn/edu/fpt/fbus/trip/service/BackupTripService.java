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
import vn.edu.fpt.fbus.trip.entity.Trip;
import vn.edu.fpt.fbus.trip.entity.Vehicle;
import vn.edu.fpt.fbus.trip.enums.TripStatus;
import vn.edu.fpt.fbus.trip.repository.TripRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class BackupTripService {

    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("HH:mm dd/MM").withZone(VN_ZONE);

    private final TripRepository tripRepo;
    private final ReservationRepository reservationRepo;
    private final UserRepository userRepo;
    private final SystemConfigService configService;
    private final NotificationService notificationService;
    private final AuditLogRepository auditLogRepo;
    private final VehicleScheduleService vehicleScheduleService;

    public BackupTripService(
            TripRepository tripRepo,
            ReservationRepository reservationRepo,
            UserRepository userRepo,
            SystemConfigService configService,
            NotificationService notificationService,
            AuditLogRepository auditLogRepo,
            VehicleScheduleService vehicleScheduleService) {
        this.tripRepo = tripRepo;
        this.reservationRepo = reservationRepo;
        this.userRepo = userRepo;
        this.configService = configService;
        this.notificationService = notificationService;
        this.auditLogRepo = auditLogRepo;
        this.vehicleScheduleService = vehicleScheduleService;
    }

    /**
     * Automatically spawns a backup trip when waitlist reaches threshold before cutoff_warn_mins.
     */
    @Transactional
    public Trip triggerAutoBackupIfNeeded(UUID mainTripId) {
        Trip mainTrip = tripRepo.findByIdForUpdate(mainTripId).orElse(null);
        if (mainTrip == null || mainTrip.getStatus() != TripStatus.OPEN || mainTrip.isBackup()) {
            return null;
        }
        Instant now = Instant.now();
        int warnMins = configService.getInt("cutoff_warn_mins", 60);
        if (!now.isBefore(mainTrip.getDepartureTime().minus(Duration.ofMinutes(warnMins)))) {
            return null;
        }
        if (tripRepo.existsByParentTripIdAndStatus(mainTrip.getId(), TripStatus.OPEN)) {
            return null;
        }

        int threshold = configService.getInt("backup_trigger_waitlist_count", 10);
        long waitlistCount = reservationRepo.countByTripIdAndStatusIn(
                mainTrip.getId(), List.of(ReservationStatus.WAITLISTED));
        if (waitlistCount < threshold) {
            return null;
        }

        return spawnBackupAndMigrate(mainTrip, null, "Tự động điều động xe tăng cường khi hàng chờ đạt " + waitlistCount);
    }

    /**
     * Manually spawns a backup trip for a coordinator and migrates waitlisted passengers.
     */
    @Transactional
    public Trip createManualBackupTrip(User coordinator, UUID mainTripId) {
        Trip mainTrip = tripRepo.findByIdForUpdate(mainTripId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy chuyến xe"));
        if (mainTrip.getStatus() != TripStatus.OPEN) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chỉ có thể mở xe tăng cường cho chuyến đang OPEN");
        }
        if (mainTrip.isBackup()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Chuyến này đã là xe tăng cường");
        }
        if (tripRepo.existsByParentTripIdAndStatus(mainTrip.getId(), TripStatus.OPEN)) {
            throw new ApiException(HttpStatus.CONFLICT, "Chuyến này đã có xe tăng cường đang mở");
        }
        return spawnBackupAndMigrate(mainTrip, coordinator, "Điều phối viên mở xe tăng cường thủ công");
    }

    private Trip spawnBackupAndMigrate(Trip mainTrip, User actor, String reason) {
        Trip backup = new Trip();
        backup.setOrigin(mainTrip.getOrigin());
        backup.setDestination(mainTrip.getDestination());
        backup.setRoute(mainTrip.getRoute());

        int minCap = Math.min(29, mainTrip.getCapacity());
        Vehicle spareVehicle = vehicleScheduleService
                .findBestAvailableVehicle(mainTrip.getDepartureTime(), mainTrip.getRoute(), minCap, true)
                .orElseGet(() -> vehicleScheduleService
                        .findBestAvailableVehicle(mainTrip.getDepartureTime(), mainTrip.getRoute(), 16, true)
                        .orElse(null));

        if (spareVehicle != null) {
            backup.setVehicle(spareVehicle);
            backup.setVehicleCode(spareVehicle.getVehicleCode());
            backup.setCapacity(spareVehicle.getCapacity());
        } else {
            backup.setVehicleCode(mainTrip.getVehicleCode() != null ? mainTrip.getVehicleCode() + "-B" : "00-B");
            backup.setCapacity(mainTrip.getCapacity());
        }

        backup.setDepartureTime(mainTrip.getDepartureTime());
        backup.setStatus(TripStatus.OPEN);
        backup.setBackup(true);
        backup.setParentTrip(mainTrip);
        backup = tripRepo.save(backup);

        List<Reservation> waitlisted = reservationRepo.findByTripIdAndStatusOrderByWaitlistSeqAscForUpdate(
                mainTrip.getId(), ReservationStatus.WAITLISTED);

        Instant now = Instant.now();
        int singleTripPrice = configService.getInt("single_trip_price", 7000);
        int pendingMins = configService.getInt("pending_payment_mins", 10);
        int migratedCount = 0;

        for (Reservation r : waitlisted) {
            if (migratedCount >= backup.getCapacity()) {
                break;
            }
            r.setTrip(backup);
            r.setWaitlistSeq(null);

            if ("PASS".equalsIgnoreCase(r.getBookingType())) {
                r.setStatus(ReservationStatus.CONFIRMED);
                reservationRepo.save(r);
                notificationService.createAndSendEmail(
                        r.getUser(), backup, "BACKUP_TRIP_ASSIGNED",
                        "Đã điều động xe tăng cường — Bạn đã có chỗ!",
                        "Vé " + r.getTicketCode() + " chuyến " + TIME_FMT.format(backup.getDepartureTime())
                                + " đã được chuyển sang xe tăng cường với trạng thái Có chỗ."
                );
            } else {
                User u = userRepo.findByIdForUpdate(r.getUser().getId()).orElse(r.getUser());
                if (u.getWalletBalance() >= singleTripPrice) {
                    u.setWalletBalance(u.getWalletBalance() - singleTripPrice);
                    userRepo.save(u);
                    r.setStatus(ReservationStatus.CONFIRMED);
                    r.setPaidAmount(singleTripPrice);
                    reservationRepo.save(r);
                    notificationService.createAndSendEmail(
                            u, backup, "BACKUP_TRIP_ASSIGNED",
                            "Đã điều động xe tăng cường — Bạn đã có chỗ!",
                            "Vé " + r.getTicketCode() + " đã được chuyển sang xe tăng cường (trừ "
                                    + singleTripPrice + "đ từ Ví F-BUS)."
                    );
                } else {
                    r.setStatus(ReservationStatus.PENDING_PAYMENT);
                    r.setPaymentExpiresAt(now.plus(Duration.ofMinutes(pendingMins)));
                    reservationRepo.save(r);
                    notificationService.createAndSendEmail(
                            u, backup, "BACKUP_TRIP_ASSIGNED",
                            "Đã điều động xe tăng cường — Vui lòng thanh toán!",
                            "Vé " + r.getTicketCode() + " đã được giữ chỗ trên xe tăng cường trong "
                                    + pendingMins + " phút. Vui lòng vào Vé của tôi để thanh toán."
                    );
                }
            }
            migratedCount++;
        }

        User auditActor = actor != null ? actor : (waitlisted.isEmpty() ? null : waitlisted.getFirst().getUser());
        if (auditActor != null) {
            AuditLog log = new AuditLog();
            log.setActor(auditActor);
            log.setEntityType("trip");
            log.setEntityId(backup.getId());
            log.setAction("AUTO_BACKUP_TRIP");
            log.setReason(reason);
            log.setNewData(Map.of(
                    "parentTripId", mainTrip.getId().toString(),
                    "migratedWaitlistCount", migratedCount,
                    "capacity", backup.getCapacity()
            ));
            auditLogRepo.save(log);
        }

        return backup;
    }
}
