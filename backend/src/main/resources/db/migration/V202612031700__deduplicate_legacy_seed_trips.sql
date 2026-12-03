-- Remove legacy sample trips (30000000-0000-0000-0000-*) from V202612022001
-- that collide on the exact same (route_id, departure_time) with the full 100-trip/day schedule.

DO $$
DECLARE
    dup_ids UUID[];
BEGIN
    SELECT array_agg(legacy.id)
    INTO dup_ids
    FROM trips legacy
    WHERE legacy.id::text LIKE '30000000-0000-0000-0000-%'
      AND EXISTS (
          SELECT 1
          FROM trips newer
          WHERE newer.route_id = legacy.route_id
            AND newer.departure_time = legacy.departure_time
            AND newer.id <> legacy.id
            AND newer.id::text NOT LIKE '30000000-0000-0000-0000-%'
      );

    IF dup_ids IS NULL OR array_length(dup_ids, 1) IS NULL THEN
        RETURN;
    END IF;

    DELETE FROM payment_transactions pt
    USING reservations r
    WHERE pt.reservation_id = r.id
      AND r.trip_id = ANY(dup_ids);

    DELETE FROM reservations
    WHERE trip_id = ANY(dup_ids);

    DELETE FROM notifications
    WHERE trip_id = ANY(dup_ids);

    DELETE FROM trip_telemetry
    WHERE trip_id = ANY(dup_ids);

    UPDATE trips
    SET parent_trip_id = NULL
    WHERE parent_trip_id = ANY(dup_ids);

    DELETE FROM trips
    WHERE id = ANY(dup_ids);
END $$;
