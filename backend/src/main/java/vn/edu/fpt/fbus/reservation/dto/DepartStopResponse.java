package vn.edu.fpt.fbus.reservation.dto;

public record DepartStopResponse(
        String tripStatus,
        int departedStopOrder,
        int nextStopOrder,
        int totalStops,
        int noShowCount,
        int expiredCount
) {}
