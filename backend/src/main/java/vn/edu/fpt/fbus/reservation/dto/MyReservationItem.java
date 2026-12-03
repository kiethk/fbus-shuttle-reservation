package vn.edu.fpt.fbus.reservation.dto;

import java.time.Instant;
import java.util.UUID;

public record MyReservationItem(
        UUID id,
        String ticketCode,
        String status,
        Integer waitlistPosition,
        TripBrief tripInfo,
        String qrData,
        boolean canCancel,
        Instant cancelDeadline,
        String entryType,
        String bookingType,
        int paidAmount,
        Instant paymentExpiresAt,
        int boardingStopOrder,
        int alightingStopOrder,
        String boardingLocationName,
        String alightingLocationName
) {}
