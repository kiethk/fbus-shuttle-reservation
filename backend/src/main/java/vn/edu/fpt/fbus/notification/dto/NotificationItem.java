package vn.edu.fpt.fbus.notification.dto;

import java.time.Instant;
import java.util.UUID;

public record NotificationItem(
        UUID id,
        UUID tripId,
        String type,
        String title,
        String message,
        boolean isRead,
        boolean emailSent,
        Instant createdAt
) {}
