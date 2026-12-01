package vn.edu.fpt.fbus.notification.controller;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.fpt.fbus.common.ApiException;
import vn.edu.fpt.fbus.notification.dto.NotificationPageResponse;
import vn.edu.fpt.fbus.notification.entity.Notification;
import vn.edu.fpt.fbus.notification.repository.NotificationRepository;
import vn.edu.fpt.fbus.user.entity.User;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private static final int MAX_PAGE_SIZE = 100;

    private final NotificationRepository notificationRepository;

    public NotificationController(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public NotificationPageResponse list(
            @AuthenticationPrincipal User user,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int limit) {
        if (page < 1 || limit < 1) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Số trang và giới hạn phải lớn hơn 0");
        }

        int pageSize = Math.min(limit, MAX_PAGE_SIZE);
        Page<Notification> result = notificationRepository.findByUserIdOrderByCreatedAtDesc(
                user.getId(), PageRequest.of(page - 1, pageSize));
        var items = result.getContent().stream()
                .map(notification -> new NotificationPageResponse.NotificationItem(
                        notification.getId(),
                        notification.getType(),
                        notification.getTitle(),
                        notification.getMessage(),
                        notification.isRead(),
                        notification.isEmailSent(),
                        notification.getCreatedAt(),
                        tripId(notification)))
                .toList();
        return new NotificationPageResponse(items, result.getTotalElements(), page, pageSize);
    }

    @PatchMapping("/{id}/read")
    @Transactional
    public Map<String, Boolean> markRead(
            @AuthenticationPrincipal User user,
            @PathVariable UUID id) {
        Notification n = notificationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy thông báo"));
        if (!n.getUser().getId().equals(user.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Không có quyền thao tác thông báo này");
        }
        n.setRead(true);
        notificationRepository.save(n);
        return Map.of("read", true);
    }

    private UUID tripId(Notification notification) {
        return notification.getTrip() == null ? null : notification.getTrip().getId();
    }
}
