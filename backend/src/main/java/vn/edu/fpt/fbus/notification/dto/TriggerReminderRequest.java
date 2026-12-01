package vn.edu.fpt.fbus.notification.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record TriggerReminderRequest(
        @NotNull(message = "Vui lòng chọn chuyến xe")
        UUID tripId,
        @NotBlank(message = "Vui lòng chọn loại thông báo (WAITLIST_WARN_60 hoặc REMINDER_30)")
        String type
) {}
