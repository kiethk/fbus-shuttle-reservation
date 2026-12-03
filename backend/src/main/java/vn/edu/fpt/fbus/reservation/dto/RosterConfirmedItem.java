package vn.edu.fpt.fbus.reservation.dto;

import java.time.Instant;
import java.util.UUID;

public record RosterConfirmedItem(
        UUID id,
        String studentId,
        String fullName,
        String ticketCode,
        String status,
        String entryType,
        Instant boardedAt,
        int boardingStopOrder,
        String boardingStopName,
        String alightingStopName
) {}
