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
        int alightingStopOrder,
        String boardingStopName,
        String alightingStopName
) {
    public RosterConfirmedItem(
            UUID id,
            String studentId,
            String fullName,
            String ticketCode,
            String status,
            String entryType,
            Instant boardedAt) {
        this(id, studentId, fullName, ticketCode, status, entryType, boardedAt, 1, 2, null, null);
    }
}
