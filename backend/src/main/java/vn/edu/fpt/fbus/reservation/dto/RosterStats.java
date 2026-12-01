package vn.edu.fpt.fbus.reservation.dto;

public record RosterStats(
        long confirmedCount,
        long boardedCount,
        long noShowCount,
        long waitlistCount,
        long availableSeats
) {}
