package vn.edu.fpt.fbus.notification.controller;

import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.notification.dto.NotificationItem;
import vn.edu.fpt.fbus.notification.entity.Notification;
import vn.edu.fpt.fbus.notification.repository.NotificationRepository;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationRepository notificationRepo;

    public NotificationController(NotificationRepository notificationRepo) {
        this.notificationRepo = notificationRepo;
    }

    @GetMapping
    public Map<String, List<NotificationItem>> list(
            @AuthenticationPrincipal User user,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int limit) {
        int safePage = Math.max(0, page - 1);
        int safeLimit = Math.min(50, Math.max(1, limit));
        List<NotificationItem> items = notificationRepo
                .findByUserIdOrderByCreatedAtDesc(user.getId(), PageRequest.of(safePage, safeLimit))
                .stream()
                .map(n -> new NotificationItem(
                        n.getId(),
                        n.getTrip() != null ? n.getTrip().getId() : null,
                        n.getType(),
                        n.getTitle(),
                        n.getMessage(),
                        n.isRead(),
                        n.isEmailSent(),
                        n.getCreatedAt()
                ))
                .toList();
        return Map.of("notifications", items);
    }

    @PatchMapping("/{id}/read")
    public Map<String, Boolean> markRead(
            @AuthenticationPrincipal User user,
            @PathVariable UUID id) {
        Notification n = notificationRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo"));
        if (!n.getUser().getId().equals(user.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Không có quyền thao tác thông báo này");
        }
        n.setRead(true);
        notificationRepo.save(n);
        return Map.of("read", true);
    }
}
