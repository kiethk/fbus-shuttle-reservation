DROP INDEX IF EXISTS uq_active_reservation_per_trip;

CREATE UNIQUE INDEX uq_active_reservation_per_trip
    ON reservations (trip_id, user_id, boarding_stop_order)
    WHERE user_id IS NOT NULL AND status IN ('CONFIRMED', 'WAITLISTED', 'BOARDED');
