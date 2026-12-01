package vn.edu.fpt.fbus.admin.dto;

import java.time.Instant;
import java.util.UUID;

public record StrikeUserRow(
        UUID id,
        String studentId,
        String fullName,
        String email,
        int strikeCount,
        Instant lockedUntil
) {}
