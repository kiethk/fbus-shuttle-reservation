package vn.edu.fpt.fbus.pass.dto;

import java.time.Instant;

public record PassStatusResponse(
        long orderCode,
        String status,
        Instant validUntil
) {}
