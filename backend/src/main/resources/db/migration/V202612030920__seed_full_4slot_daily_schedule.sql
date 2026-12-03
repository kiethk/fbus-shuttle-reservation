-- Seed full 4-slot FPTU daily schedule (5 inbound + 5 outbound trips/route/day = ~100 trips/day)
-- across all 10 F-BUS route pairs & 18 vehicles for the next 7 days (idempotent).

WITH route_vehicles (route_code, vehicle_code, offset_min) AS (
  VALUES
    -- 10 Inbound routes (to FPTU Campus)
    ('FB-01-IN',  '01', 0),
    ('FB-01E-IN', '09', 5),
    ('FB-02-IN',  '04', 0),
    ('FB-03-IN',  '06', 5),
    ('FB-04-IN',  '17', 10),
    ('FB-05-IN',  '03', 0),
    ('FB-06-IN',  '11', 5),
    ('FB-07-IN',  '12', 10),
    ('FB-08-IN',  '14', 5),
    ('FB-09-IN',  '15', 10),
    -- 10 Outbound routes (from FPTU Campus)
    ('FB-01-OUT', '02', 0),
    ('FB-01E-OUT','10', 5),
    ('FB-02-OUT', '05', 0),
    ('FB-03-OUT', '07', 5),
    ('FB-04-OUT', '18', 10),
    ('FB-05-OUT', '03', 5),
    ('FB-06-OUT', '13', 0),
    ('FB-07-OUT', '12', 10),
    ('FB-08-OUT', '14', 5),
    ('FB-09-OUT', '16', 10)
),
inbound_slots (base_time) AS (
  VALUES
    (TIME '06:45'),
    (TIME '09:00'),
    (TIME '12:00'),
    (TIME '14:30'),
    (TIME '17:00')
),
outbound_slots (base_time) AS (
  VALUES
    (TIME '09:45'),
    (TIME '12:30'),
    (TIME '15:00'),
    (TIME '17:15'),
    (TIME '19:30')
),
expanded_schedule AS (
  SELECT rv.route_code, rv.vehicle_code, (s.base_time + make_interval(mins => rv.offset_min))::TIME AS dep_time
  FROM route_vehicles rv
  CROSS JOIN inbound_slots s
  WHERE rv.route_code LIKE '%-IN'
  UNION ALL
  SELECT rv.route_code, rv.vehicle_code, (s.base_time + make_interval(mins => rv.offset_min))::TIME AS dep_time
  FROM route_vehicles rv
  CROSS JOIN outbound_slots s
  WHERE rv.route_code LIKE '%-OUT'
),
days AS (
  SELECT generate_series(0, 6) AS day_offset
)
INSERT INTO trips (origin_id, destination_id, route_id, vehicle_id, vehicle_code, departure_time, capacity, status)
SELECT
  first_stop.location_id,
  last_stop.location_id,
  r.id,
  v.id,
  v.vehicle_code,
  ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE + d.day_offset + es.dep_time) AT TIME ZONE 'Asia/Ho_Chi_Minh',
  v.capacity,
  'OPEN'::trip_status
FROM expanded_schedule es
CROSS JOIN days d
JOIN routes r ON r.code = es.route_code
JOIN vehicles v ON v.vehicle_code = es.vehicle_code
JOIN route_stops first_stop ON first_stop.route_id = r.id AND first_stop.stop_order = 1
JOIN route_stops last_stop ON last_stop.route_id = r.id
  AND last_stop.stop_order = (SELECT MAX(rs.stop_order) FROM route_stops rs WHERE rs.route_id = r.id)
WHERE NOT EXISTS (
  SELECT 1
  FROM trips existing
  WHERE existing.route_id = r.id
    AND existing.departure_time = (((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE + d.day_offset + es.dep_time) AT TIME ZONE 'Asia/Ho_Chi_Minh')
);
