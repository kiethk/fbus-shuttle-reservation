package vn.edu.fpt.fbus.admin.controller;

import vn.edu.fpt.fbus.admin.dto.AdminAppealRow;
import vn.edu.fpt.fbus.admin.dto.AuditLogRow;
import vn.edu.fpt.fbus.admin.dto.ResetStrikeRequest;
import vn.edu.fpt.fbus.admin.dto.ReviewAppealRequest;
import vn.edu.fpt.fbus.admin.dto.StrikeUserRow;
import vn.edu.fpt.fbus.admin.dto.TransactionRow;
import vn.edu.fpt.fbus.admin.entity.AuditLog;
import vn.edu.fpt.fbus.admin.entity.StrikeAppeal;
import vn.edu.fpt.fbus.admin.enums.AppealStatus;
import vn.edu.fpt.fbus.admin.repository.AuditLogRepository;
import vn.edu.fpt.fbus.admin.repository.StrikeAppealRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.notification.service.NotificationService;
import vn.edu.fpt.fbus.pass.enums.PaymentStatus;
import vn.edu.fpt.fbus.pass.entity.PaymentTransaction;
import vn.edu.fpt.fbus.pass.repository.PaymentTransactionRepository;
import vn.edu.fpt.fbus.user.entity.User;
import vn.edu.fpt.fbus.user.repository.UserRepository;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
public class AdminOpsController {

    private final PaymentTransactionRepository txRepo;
    private final AuditLogRepository auditRepo;
    private final StrikeAppealRepository appealRepo;
    private final UserRepository userRepo;
    private final NotificationService notificationService;

    @PersistenceContext
    private EntityManager em;

    public AdminOpsController(
            PaymentTransactionRepository txRepo,
            AuditLogRepository auditRepo,
            StrikeAppealRepository appealRepo,
            UserRepository userRepo,
            NotificationService notificationService) {
        this.txRepo = txRepo;
        this.auditRepo = auditRepo;
        this.appealRepo = appealRepo;
        this.userRepo = userRepo;
        this.notificationService = notificationService;
    }

    @GetMapping("/transactions")
    @Transactional(readOnly = true)
    public Map<String, Object> listTransactions(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        var pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)));
        Page<PaymentTransaction> result = (status != null && !status.isBlank())
                ? txRepo.findByStatusOrderByCreatedAtDesc(PaymentStatus.valueOf(status.toUpperCase()), pageable)
                : txRepo.findAllByOrderByCreatedAtDesc(pageable);

        List<TransactionRow> items = result.getContent().stream()
                .map(t -> new TransactionRow(
                        t.getId(), t.getOrderCode(), t.getAmount(), t.getStatus().name(),
                        t.getUser().getStudentId(), t.getUser().getFullName(),
                        t.getPaidAt(), t.getCreatedAt()))
                .toList();

        return Map.of("items", items, "total", result.getTotalElements(), "page", page);
    }

    @GetMapping("/audit-logs")
    @Transactional(readOnly = true)
    public Map<String, Object> listAuditLogs(
            @RequestParam(required = false) String entityType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        var pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)));
        Page<AuditLog> result = (entityType != null && !entityType.isBlank())
                ? auditRepo.findByEntityTypeOrderByCreatedAtDesc(entityType.trim(), pageable)
                : auditRepo.findAllByOrderByCreatedAtDesc(pageable);

        List<AuditLogRow> items = result.getContent().stream()
                .map(a -> new AuditLogRow(
                        a.getId(), a.getActor().getEmail(), a.getEntityType(), a.getEntityId(),
                        a.getAction(), a.getReason(), a.getOldData(), a.getNewData(), a.getCreatedAt()))
                .toList();

        return Map.of("items", items, "total", result.getTotalElements(), "page", page);
    }

    @GetMapping("/appeals")
    @Transactional(readOnly = true)
    public Map<String, Object> listAppeals(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        var pageable = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)));
        Page<StrikeAppeal> result = (status != null && !status.isBlank())
                ? appealRepo.findByStatusOrderByCreatedAtDesc(AppealStatus.valueOf(status.toUpperCase()), pageable)
                : appealRepo.findAllByOrderByCreatedAtDesc(pageable);

        List<AdminAppealRow> items = result.getContent().stream()
                .map(a -> new AdminAppealRow(
                        a.getId(), a.getUser().getStudentId(), a.getUser().getFullName(),
                        a.getUser().getEmail(), a.getReason(), a.getStatus().name(),
                        a.getAdminNote(), a.getReviewedAt(), a.getCreatedAt()))
                .toList();

        return Map.of("items", items, "total", result.getTotalElements(), "page", page);
    }

    @PostMapping("/appeals/{id}/review")
    @Transactional
    public AdminAppealRow reviewAppeal(
            @AuthenticationPrincipal User admin,
            @PathVariable UUID id,
            @Valid @RequestBody ReviewAppealRequest req) {
        StrikeAppeal appeal = appealRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn mở khóa"));
        if (appeal.getStatus() != AppealStatus.PENDING) {
            throw new ApiException(HttpStatus.CONFLICT, "Đơn này đã được xử lý trước đó");
        }

        String action = req.action().trim().toUpperCase();
        Instant now = Instant.now();
        User student = userRepo.findByIdForUpdate(appeal.getUser().getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên"));

        if ("APPROVE".equals(action)) {
            Instant oldLocked = student.getLockedUntil();
            student.setLockedUntil(null);
            student.setStrikeCount(0);
            userRepo.save(student);

            appeal.setStatus(AppealStatus.APPROVED);
            appeal.setAdminNote(req.adminNote());
            appeal.setReviewedBy(admin);
            appeal.setReviewedAt(now);
            appealRepo.save(appeal);

            AuditLog logEntry = new AuditLog();
            logEntry.setActor(admin);
            logEntry.setEntityType("appeal");
            logEntry.setEntityId(appeal.getId());
            logEntry.setAction("REVIEW_APPEAL");
            logEntry.setReason(req.adminNote());
            logEntry.setOldData(Map.of("lockedUntil", String.valueOf(oldLocked)));
            logEntry.setNewData(Map.of("status", "APPROVED", "lockedUntil", "null"));
            auditRepo.save(logEntry);

            notificationService.createInApp(
                    student, null, "APPEAL_RESULT",
                    "Đơn xin mở khóa đã được duyệt",
                    "Tài khoản của bạn đã được mở khóa đặt chỗ và xóa điểm Strike."
            );
        } else if ("REJECT".equals(action)) {
            if (req.adminNote() == null || req.adminNote().isBlank()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập lý do từ chối");
            }
            appeal.setStatus(AppealStatus.REJECTED);
            appeal.setAdminNote(req.adminNote().trim());
            appeal.setReviewedBy(admin);
            appeal.setReviewedAt(now);
            appealRepo.save(appeal);

            AuditLog logEntry = new AuditLog();
            logEntry.setActor(admin);
            logEntry.setEntityType("appeal");
            logEntry.setEntityId(appeal.getId());
            logEntry.setAction("REVIEW_APPEAL");
            logEntry.setReason(req.adminNote().trim());
            logEntry.setNewData(Map.of("status", "REJECTED"));
            auditRepo.save(logEntry);

            notificationService.createInApp(
                    student, null, "APPEAL_RESULT",
                    "Đơn xin mở khóa bị từ chối",
                    "Lý do: " + req.adminNote().trim()
            );
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Action phải là APPROVE hoặc REJECT");
        }

        return new AdminAppealRow(
                appeal.getId(), student.getStudentId(), student.getFullName(),
                student.getEmail(), appeal.getReason(), appeal.getStatus().name(),
                appeal.getAdminNote(), appeal.getReviewedAt(), appeal.getCreatedAt()
        );
    }

    @SuppressWarnings("unchecked")
    @GetMapping("/stats")
    @Transactional(readOnly = true)
    public Map<String, Object> stats() {
        Number totalRevenue = (Number) em.createNativeQuery(
                "SELECT COALESCE(SUM(amount), 0) FROM payment_transactions WHERE status = 'PAID'")
                .getSingleResult();
        Number activePasses = (Number) em.createNativeQuery(
                "SELECT COUNT(DISTINCT user_id) FROM monthly_passes WHERE valid_until > NOW()")
                .getSingleResult();
        Number lockedUsers = (Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM users WHERE locked_until > NOW()")
                .getSingleResult();
        Number pendingAppeals = (Number) em.createNativeQuery(
                "SELECT COUNT(*) FROM strike_appeals WHERE status = 'PENDING'")
                .getSingleResult();

        List<Object[]> tripRows = em.createNativeQuery("""
                SELECT t.id, o.name AS origin, d.name AS destination, t.departure_time, t.capacity,
                       COUNT(r.id) FILTER (WHERE r.status = 'BOARDED') AS boarded_count,
                       COUNT(r.id) FILTER (WHERE r.status = 'NO_SHOW') AS no_show_count
                FROM trips t
                JOIN locations o ON o.id = t.origin_id
                JOIN locations d ON d.id = t.destination_id
                LEFT JOIN reservations r ON r.trip_id = t.id
                GROUP BY t.id, o.name, d.name, t.departure_time, t.capacity
                ORDER BY t.departure_time DESC
                LIMIT 20
                """).getResultList();

        List<Map<String, Object>> tripStats = tripRows.stream().map(row -> {
            int cap = ((Number) row[4]).intValue();
            int boarded = ((Number) row[5]).intValue();
            int noShow = ((Number) row[6]).intValue();
            double fillRate = cap > 0 ? Math.round((boarded * 1000.0) / cap) / 10.0 : 0.0;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("tripId", row[0]);
            m.put("origin", row[1]);
            m.put("destination", row[2]);
            m.put("departureTime", row[3]);
            m.put("capacity", cap);
            m.put("boardedCount", boarded);
            m.put("noShowCount", noShow);
            m.put("fillRatePercent", fillRate);
            return m;
        }).toList();

        return Map.of(
                "totalRevenuePaid", totalRevenue.longValue(),
                "activePassesCount", activePasses.longValue(),
                "lockedUsersCount", lockedUsers.longValue(),
                "pendingAppealsCount", pendingAppeals.longValue(),
                "tripStats", tripStats
        );
    }

    @GetMapping("/strikes")
    @Transactional(readOnly = true)
    public Map<String, List<StrikeUserRow>> listStrikes() {
        List<StrikeUserRow> rows = userRepo.findStudentsWithStrikesOrLocked(Instant.now())
                .stream()
                .map(u -> new StrikeUserRow(
                        u.getId(),
                        u.getStudentId(),
                        u.getFullName(),
                        u.getEmail(),
                        u.getStrikeCount(),
                        u.getLockedUntil()
                ))
                .toList();
        return Map.of("users", rows);
    }

    @PostMapping("/strikes/{userId}/reset")
    @Transactional
    public StrikeUserRow resetStrike(
            @AuthenticationPrincipal User admin,
            @PathVariable UUID userId,
            @Valid @RequestBody(required = false) ResetStrikeRequest req) {
        User student = userRepo.findByIdForUpdate(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy sinh viên"));

        int oldStrikes = student.getStrikeCount();
        Instant oldLockedUntil = student.getLockedUntil();

        student.setStrikeCount(0);
        student.setLockedUntil(null);
        userRepo.save(student);

        String reason = (req != null && req.reason() != null && !req.reason().isBlank())
                ? req.reason().trim()
                : "Admin mở khóa Strike thủ công";

        AuditLog logEntry = new AuditLog();
        logEntry.setActor(admin);
        logEntry.setEntityType("user");
        logEntry.setEntityId(student.getId());
        logEntry.setAction("UNLOCK_STRIKE");
        logEntry.setReason(reason);
        logEntry.setOldData(Map.of(
                "strikeCount", oldStrikes,
                "lockedUntil", oldLockedUntil != null ? oldLockedUntil.toString() : "null"
        ));
        logEntry.setNewData(Map.of("strikeCount", 0, "lockedUntil", "null"));
        auditRepo.save(logEntry);

        notificationService.createAndSendEmail(
                student, null, "APPEAL_RESULT",
                "Tài khoản đã được mở khóa Strike",
                "Quản trị viên đã mở khóa và đặt lại điểm vi phạm (Strike = 0) cho tài khoản của bạn. Lý do: " + reason
        );

        return new StrikeUserRow(
                student.getId(),
                student.getStudentId(),
                student.getFullName(),
                student.getEmail(),
                student.getStrikeCount(),
                student.getLockedUntil()
        );
    }
}
