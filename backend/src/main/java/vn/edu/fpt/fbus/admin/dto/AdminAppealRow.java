package vn.edu.fpt.fbus.admin.dto;

import java.time.Instant;
import java.util.UUID;

public record AdminAppealRow(
        UUID id,
        String studentId,
        String fullName,
        String email,
        String reason,
        String status,
        String adminNote,
        Instant reviewedAt,
        Instant createdAt
) {}
