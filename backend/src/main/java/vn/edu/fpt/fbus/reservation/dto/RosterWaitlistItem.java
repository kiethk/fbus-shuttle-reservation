package vn.edu.fpt.fbus.reservation.dto;

import java.util.UUID;

public record RosterWaitlistItem(
        UUID id,
        String studentId,
        String fullName,
        String ticketCode,
        String status,
        int position,
        int boardingStopOrder,
        int alightingStopOrder,
        String boardingStopName,
        String alightingStopName
) {
    public RosterWaitlistItem(
            UUID id,
            String studentId,
            String fullName,
            String ticketCode,
            String status,
            int position) {
        this(id, studentId, fullName, ticketCode, status, position, 1, 2, null, null);
    }
}
