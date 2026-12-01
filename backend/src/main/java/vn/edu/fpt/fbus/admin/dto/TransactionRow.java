package vn.edu.fpt.fbus.admin.dto;

import java.time.Instant;
import java.util.UUID;

public record TransactionRow(
        UUID id,
        long orderCode,
        int amount,
        String status,
        String studentId,
        String fullName,
        Instant paidAt,
        Instant createdAt
) {}
