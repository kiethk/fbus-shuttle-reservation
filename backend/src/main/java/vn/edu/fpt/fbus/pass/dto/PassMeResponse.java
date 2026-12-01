package vn.edu.fpt.fbus.pass.dto;

import java.time.Instant;

public record PassMeResponse(
        boolean hasPass,
        Instant validFrom,
        Instant validUntil,
        long daysLeft,
        Long pendingOrder
) {}
