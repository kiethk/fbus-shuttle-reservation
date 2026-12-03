-- Remove leftover test trips with unrealistic capacity (< 16 seats) that have no reservations,
-- and normalize any legacy Phase-1 seed trips to match their assigned vehicle capacity.

WITH junk_trips AS (
    SELECT t.id
    FROM trips t
    WHERE t.capacity < 16
      AND t.id <> '20000000-0000-0000-0000-000000000002'::uuid
      AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.trip_id = t.id)
      AND NOT EXISTS (SELECT 1 FROM trips child WHERE child.parent_trip_id = t.id)
)
DELETE FROM notifications
WHERE trip_id IN (SELECT id FROM junk_trips);

WITH junk_trips AS (
    SELECT t.id
    FROM trips t
    WHERE t.capacity < 16
      AND t.id <> '20000000-0000-0000-0000-000000000002'::uuid
      AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.trip_id = t.id)
      AND NOT EXISTS (SELECT 1 FROM trips child WHERE child.parent_trip_id = t.id)
)
DELETE FROM trip_telemetry
WHERE trip_id IN (SELECT id FROM junk_trips);

DELETE FROM trips t
WHERE t.capacity < 16
  AND t.id <> '20000000-0000-0000-0000-000000000002'::uuid
  AND NOT EXISTS (SELECT 1 FROM reservations r WHERE r.trip_id = t.id)
  AND NOT EXISTS (SELECT 1 FROM trips child WHERE child.parent_trip_id = t.id);

UPDATE trips t
SET capacity = COALESCE(
    (SELECT v.capacity FROM vehicles v WHERE v.id = t.vehicle_id),
    29
)
WHERE t.capacity < 16;
