package vn.edu.fpt.fbus.admin.dto;

import vn.edu.fpt.fbus.admin.entity.StrikeAppeal;

import java.time.Instant;
import java.util.UUID;

public record AppealItem(
        UUID id,
        String reason,
        String status,
        String adminNote,
        Instant reviewedAt,
        Instant createdAt
) {
    public static AppealItem from(StrikeAppeal a) {
        return new AppealItem(a.getId(), a.getReason(), a.getStatus().name(),
                a.getAdminNote(), a.getReviewedAt(), a.getCreatedAt());
    }
}
