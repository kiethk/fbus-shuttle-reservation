package vn.edu.fpt.fbus.admin.dto;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record AuditLogRow(
        UUID id,
        String actorEmail,
        String entityType,
        UUID entityId,
        String action,
        String reason,
        Map<String, Object> oldData,
        Map<String, Object> newData,
        Instant createdAt
) {}
