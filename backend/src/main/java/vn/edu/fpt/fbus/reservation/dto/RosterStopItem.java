package vn.edu.fpt.fbus.reservation.dto;

import java.time.Instant;

public record RosterStopItem(
        int stopOrder,
        String locationName,
        Instant scheduledTime
) {}
