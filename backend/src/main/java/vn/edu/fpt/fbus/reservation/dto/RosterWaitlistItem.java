package vn.edu.fpt.fbus.reservation.dto;

import java.util.UUID;

public record RosterWaitlistItem(
        UUID id,
        String studentId,
        String fullName,
        String ticketCode,
        String status,
        int position
) {}
