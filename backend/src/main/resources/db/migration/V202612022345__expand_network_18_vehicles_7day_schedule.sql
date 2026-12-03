-- Expand F-BUS network with 4 new student corridors (Quận 7, Gò Vấp, Bình Dương - Dĩ An, Quận 2 - Thảo Điền),
-- grow fleet from 10 to 18 vehicles (01..18), and seed a 7-day rolling schedule so live telemetry & routing
-- stay active through the demo week without expiring.

-- 1. Seed 11 new F-BUS stops with verified OpenStreetMap coordinates
INSERT INTO locations (name, kind, address_note, lat, lng, is_active)
VALUES
  -- FB-06: Quận 7
  ('SC VivoCity Quận 7',          'PICKUP_POINT', '1058 Nguyễn Văn Linh, Tân Phong, Quận 7',          10.7294, 106.7035, TRUE),
  ('Lotte Mart Quận 7',           'PICKUP_POINT', '469 Nguyễn Hữu Thọ, Tân Hưng, Quận 7',             10.7408, 106.7019, TRUE),
  ('Chân Cầu Phú Mỹ (Quận 7)',    'PICKUP_POINT', 'Đường Huỳnh Tấn Phát - Nguyễn Văn Quỳ, Quận 7',    10.7469, 106.7438, TRUE),
  ('Ngã tư MK (Xa lộ Hà Nội)',    'PICKUP_POINT', 'Xa lộ Hà Nội - Tây Hòa, TP. Thủ Đức',              10.8286, 106.7623, TRUE),
  -- FB-07: Gò Vấp - Bình Thạnh
  ('Emart Gò Vấp',                'PICKUP_POINT', '366 Phan Văn Trị, Phường 5, Gò Vấp',               10.8226, 106.6939, TRUE),
  ('Ngã 5 Chuồng Chó (Gò Vấp)',   'PICKUP_POINT', 'Vòng xoay Ngã 6 Gò Vấp, Nguyễn Kiệm - Quang Trung',10.8271, 106.6789, TRUE),
  ('Bến xe Miền Đông cũ',         'PICKUP_POINT', '292 Đinh Bộ Lĩnh, Phường 26, Bình Thạnh',          10.8143, 106.7113, TRUE),
  -- FB-08: Bình Dương - Dĩ An
  ('GO! Dĩ An (Big C)',           'PICKUP_POINT', 'Quốc lộ 1K, Đông Hòa, TP. Dĩ An, Bình Dương',      10.8768, 106.7746, TRUE),
  ('Chợ Dĩ An',                   'PICKUP_POINT', 'Đường Nguyễn An Ninh, TP. Dĩ An, Bình Dương',      10.9069, 106.7695, TRUE),
  -- FB-09: Quận 2 / Thảo Điền
  ('Estella Place (Quận 2)',      'PICKUP_POINT', '88 Song Hành Xa lộ Hà Nội, An Phú, TP. Thủ Đức',   10.8017, 106.7478, TRUE),
  ('Vincom Mega Mall Thảo Điền',  'PICKUP_POINT', '161 Võ Nguyên Giáp, Thảo Điền, TP. Thủ Đức',       10.8022, 106.7405, TRUE)
ON CONFLICT (name) DO UPDATE
  SET lat = EXCLUDED.lat,
      lng = EXCLUDED.lng,
      address_note = EXCLUDED.address_note,
      is_active = TRUE;

-- 2. Expand fleet from 10 to 18 vehicles (vehicles 11..18)
INSERT INTO vehicles (vehicle_code, license_plate, capacity, avg_speed_kmh, fuel_cost_per_km, fuel_level_pct, is_active)
VALUES
  ('11', '51B-203.11', 45, 36.0, 4200, 96.0, TRUE),
  ('12', '51B-203.12', 45, 36.0, 4200, 91.0, TRUE),
  ('13', '51B-203.13', 45, 36.0, 4200, 88.0, TRUE),
  ('14', '51B-203.14', 29, 40.0, 3200, 94.0, TRUE),
  ('15', '51B-203.15', 29, 40.0, 3200, 89.0, TRUE),
  ('16', '51B-203.16', 29, 40.0, 3200, 92.0, TRUE),
  ('17', '51B-203.17', 16, 45.0, 2200, 98.0, TRUE),
  ('18', '51B-203.18', 16, 45.0, 2200, 95.0, TRUE)
ON CONFLICT (vehicle_code) DO NOTHING;

-- 3. Seed 8 new F-BUS routes (4 Inbound + 4 Outbound)
INSERT INTO routes (code, name, mode, service_type, total_distance_km, base_fare_vnd, headway_mins, is_active)
VALUES
  ('FB-06-IN',  'Quận 7 (SC VivoCity - Cầu Phú Mỹ - MK) -> FPTU',       'FBUS', 'STANDARD', 19.5, 7000, 30, TRUE),
  ('FB-06-OUT', 'FPTU -> Ngã tư MK - Cầu Phú Mỹ - Quận 7',              'FBUS', 'STANDARD', 19.5, 7000, 30, TRUE),
  ('FB-07-IN',  'Gò Vấp (Ngã 5 - Emart - BX Miền Đông) -> FPTU',        'FBUS', 'STANDARD', 18.0, 7000, 30, TRUE),
  ('FB-07-OUT', 'FPTU -> Gigamall - BX Miền Đông - Emart Gò Vấp',       'FBUS', 'STANDARD', 18.0, 7000, 30, TRUE),
  ('FB-08-IN',  'Dĩ An (Chợ Dĩ An - GO! Dĩ An - KTX B) -> FPTU',        'FBUS', 'STANDARD', 12.5, 7000, 20, TRUE),
  ('FB-08-OUT', 'FPTU -> KTX B - GO! Dĩ An - Chợ Dĩ An',                'FBUS', 'STANDARD', 12.5, 7000, 20, TRUE),
  ('FB-09-IN',  'Quận 2 (Thảo Điền - Estella - Ga An Phú) -> FPTU',     'FBUS', 'STANDARD', 11.2, 7000, 20, TRUE),
  ('FB-09-OUT', 'FPTU -> Ga An Phú - Estella - Thảo Điền (Quận 2)',     'FBUS', 'STANDARD', 11.2, 7000, 20, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 4. Seed ordered route_stops for FB-06..FB-09
WITH stop_defs (route_code, stop_order, loc_name, dist_km, offset_mins) AS (
  VALUES
    -- FB-06-IN / OUT (Quận 7 <-> FPTU)
    ('FB-06-IN',  1, 'SC VivoCity Quận 7',          0.0,  0),
    ('FB-06-IN',  2, 'Lotte Mart Quận 7',           1.8,  5),
    ('FB-06-IN',  3, 'Chân Cầu Phú Mỹ (Quận 7)',    6.8,  16),
    ('FB-06-IN',  4, 'Ngã tư MK (Xa lộ Hà Nội)',    15.5, 36),
    ('FB-06-IN',  5, 'FPTU Campus',                 19.5, 46),
    ('FB-06-OUT', 1, 'FPTU Campus',                 0.0,  0),
    ('FB-06-OUT', 2, 'Ngã tư MK (Xa lộ Hà Nội)',    4.0,  10),
    ('FB-06-OUT', 3, 'Chân Cầu Phú Mỹ (Quận 7)',    12.7, 30),
    ('FB-06-OUT', 4, 'Lotte Mart Quận 7',           17.7, 41),
    ('FB-06-OUT', 5, 'SC VivoCity Quận 7',          19.5, 46),

    -- FB-07-IN / OUT (Gò Vấp - Bình Thạnh <-> FPTU)
    ('FB-07-IN',  1, 'Ngã 5 Chuồng Chó (Gò Vấp)',   0.0,  0),
    ('FB-07-IN',  2, 'Emart Gò Vấp',                2.0,  6),
    ('FB-07-IN',  3, 'Bến xe Miền Đông cũ',         5.6,  16),
    ('FB-07-IN',  4, 'Gigamall Phạm Văn Đồng',      9.4,  26),
    ('FB-07-IN',  5, 'FPTU Campus',                 18.0, 46),
    ('FB-07-OUT', 1, 'FPTU Campus',                 0.0,  0),
    ('FB-07-OUT', 2, 'Gigamall Phạm Văn Đồng',      8.6,  20),
    ('FB-07-OUT', 3, 'Bến xe Miền Đông cũ',         12.4, 30),
    ('FB-07-OUT', 4, 'Emart Gò Vấp',                16.0, 40),
    ('FB-07-OUT', 5, 'Ngã 5 Chuồng Chó (Gò Vấp)',   18.0, 46),

    -- FB-08-IN / OUT (Bình Dương - Dĩ An <-> FPTU)
    ('FB-08-IN',  1, 'Chợ Dĩ An',                   0.0,  0),
    ('FB-08-IN',  2, 'GO! Dĩ An (Big C)',           3.6,  9),
    ('FB-08-IN',  3, 'KTX Khu B',                   6.8,  17),
    ('FB-08-IN',  4, 'FPTU Campus',                 12.5, 31),
    ('FB-08-OUT', 1, 'FPTU Campus',                 0.0,  0),
    ('FB-08-OUT', 2, 'KTX Khu B',                   5.7,  14),
    ('FB-08-OUT', 3, 'GO! Dĩ An (Big C)',           8.9,  22),
    ('FB-08-OUT', 4, 'Chợ Dĩ An',                   12.5, 31),

    -- FB-09-IN / OUT (Quận 2 / Thảo Điền <-> FPTU)
    ('FB-09-IN',  1, 'Vincom Mega Mall Thảo Điền',  0.0,  0),
    ('FB-09-IN',  2, 'Estella Place (Quận 2)',      1.2,  4),
    ('FB-09-IN',  3, 'Ga Metro An Phú',             2.0,  7),
    ('FB-09-IN',  4, 'FPTU Campus',                 11.2, 26),
    ('FB-09-OUT', 1, 'FPTU Campus',                 0.0,  0),
    ('FB-09-OUT', 2, 'Ga Metro An Phú',             9.2,  19),
    ('FB-09-OUT', 3, 'Estella Place (Quận 2)',      10.0, 22),
    ('FB-09-OUT', 4, 'Vincom Mega Mall Thảo Điền',  11.2, 26)
)
INSERT INTO route_stops (route_id, location_id, stop_order, distance_from_start_km, estimated_offset_mins)
SELECT r.id, l.id, sd.stop_order, sd.dist_km, sd.offset_mins
FROM stop_defs sd
JOIN routes r ON r.code = sd.route_code
JOIN locations l ON l.name = sd.loc_name
ON CONFLICT (route_id, stop_order) DO NOTHING;

-- 5. Seed a 7-day rolling schedule (day_offset 0..6) across all 10 F-BUS route pairs & 18 vehicles
--    Idempotent: skips any (route_id, vehicle_id, departure_time) that already exists.
WITH schedule_template (route_code, vehicle_code, dep_time) AS (
  VALUES
    -- Morning inbound (10 routes, vehicles 01..18)
    ('FB-01-IN',  '01', TIME '06:45'),
    ('FB-01E-IN', '09', TIME '07:05'),
    ('FB-02-IN',  '04', TIME '07:00'),
    ('FB-03-IN',  '06', TIME '06:50'),
    ('FB-04-IN',  '17', TIME '07:15'),
    ('FB-05-IN',  '03', TIME '06:35'),
    ('FB-06-IN',  '11', TIME '06:30'),
    ('FB-07-IN',  '12', TIME '06:35'),
    ('FB-08-IN',  '14', TIME '06:55'),
    ('FB-09-IN',  '15', TIME '07:00'),
    -- Midday inbound / feeder for live demo testing at noon
    ('FB-01-IN',  '02', TIME '12:15'),
    ('FB-04-IN',  '18', TIME '12:25'),
    ('FB-06-IN',  '13', TIME '12:00'),
    ('FB-09-IN',  '16', TIME '12:20'),
    -- Afternoon outbound (return home)
    ('FB-01-OUT', '01', TIME '16:45'),
    ('FB-01E-OUT','10', TIME '16:50'),
    ('FB-02-OUT', '05', TIME '16:45'),
    ('FB-03-OUT', '07', TIME '17:00'),
    ('FB-04-OUT', '08', TIME '17:05'),
    ('FB-05-OUT', '03', TIME '17:15'),
    ('FB-06-OUT', '11', TIME '17:10'),
    ('FB-07-OUT', '12', TIME '17:15'),
    ('FB-08-OUT', '14', TIME '16:55'),
    ('FB-09-OUT', '15', TIME '17:00')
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
  ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE + d.day_offset + st.dep_time) AT TIME ZONE 'Asia/Ho_Chi_Minh',
  v.capacity,
  'OPEN'::trip_status
FROM schedule_template st
CROSS JOIN days d
JOIN routes r ON r.code = st.route_code
JOIN vehicles v ON v.vehicle_code = st.vehicle_code
JOIN route_stops first_stop ON first_stop.route_id = r.id AND first_stop.stop_order = 1
JOIN route_stops last_stop ON last_stop.route_id = r.id
  AND last_stop.stop_order = (SELECT MAX(rs.stop_order) FROM route_stops rs WHERE rs.route_id = r.id)
WHERE NOT EXISTS (
  SELECT 1
  FROM trips existing
  WHERE existing.route_id = r.id
    AND existing.vehicle_id = v.id
    AND existing.departure_time = (((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE + d.day_offset + st.dep_time) AT TIME ZONE 'Asia/Ho_Chi_Minh')
);
