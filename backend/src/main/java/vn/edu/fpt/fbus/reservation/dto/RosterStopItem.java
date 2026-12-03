package vn.edu.fpt.fbus.reservation.dto;

import java.util.UUID;

public record RosterStopItem(
        int stopOrder,
        UUID locationId,
        String name,
        int estimatedOffsetMins
) {}
