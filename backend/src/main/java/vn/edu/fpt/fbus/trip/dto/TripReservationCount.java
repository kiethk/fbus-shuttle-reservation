package vn.edu.fpt.fbus.trip.dto;

import vn.edu.fpt.fbus.reservation.enums.ReservationStatus;

import java.util.UUID;

public record TripReservationCount(UUID tripId, ReservationStatus status, Long count) {
}
