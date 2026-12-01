package vn.edu.fpt.fbus.auth.dto;

import vn.edu.fpt.fbus.user.entity.User;

import java.time.Instant;
import java.util.UUID;

public record UserSummary(
        UUID id,
        String studentId,
        String email,
        String fullName,
        String role,
        int strikeCount,
        Instant lockedUntil,
        boolean active
) {
    public static UserSummary from(User u) {
        return new UserSummary(
                u.getId(),
                u.getStudentId(),
                u.getEmail(),
                u.getFullName(),
                u.getRole().name(),
                u.getStrikeCount(),
                u.getLockedUntil(),
                u.isActive()
        );
    }
}
