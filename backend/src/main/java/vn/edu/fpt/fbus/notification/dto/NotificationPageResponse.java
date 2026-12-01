package vn.edu.fpt.fbus.notification.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record NotificationPageResponse(List<NotificationItem> items, long total, int page, int limit) {

    public record NotificationItem(
            UUID id,
            String type,
            String title,
            String message,
            boolean isRead,
            boolean emailSent,
            Instant createdAt,
            UUID tripId
    ) {
    }
}
