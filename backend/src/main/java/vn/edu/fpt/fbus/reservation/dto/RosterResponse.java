package vn.edu.fpt.fbus.reservation.dto;

import java.util.List;

public record RosterResponse(
        RosterTripSummary trip,
        RosterStats stats,
        List<RosterConfirmedItem> confirmed,
        List<RosterWaitlistItem> waitlist
) {}
