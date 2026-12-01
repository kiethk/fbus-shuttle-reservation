package vn.edu.fpt.fbus.reservation.enums;

import vn.edu.fpt.fbus.reservation.entity.Reservation;

public enum ReservationStatus {
    PENDING_PAYMENT,
    CONFIRMED,
    WAITLISTED,
    BOARDED,
    CANCELLED,
    NO_SHOW,
    EXPIRED
}
