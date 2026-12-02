-- 1. Extend locations with geographic coordinates
ALTER TABLE locations
  ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;

-- 2. Create vehicles table (physical attributes for trade-off & telemetry)
CREATE TABLE IF NOT EXISTS vehicles (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_code      VARCHAR(20) NOT NULL UNIQUE,
  license_plate     VARCHAR(30),
  capacity          INT NOT NULL CHECK (capacity > 0),
  avg_speed_kmh     DOUBLE PRECISION NOT NULL DEFAULT 38.0,
  fuel_cost_per_km  INT NOT NULL DEFAULT 3500,
  fuel_level_pct    DOUBLE PRECISION NOT NULL DEFAULT 100.0,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Create routes and route_stops tables
CREATE TABLE IF NOT EXISTS routes (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code              VARCHAR(20) NOT NULL UNIQUE,
  name              VARCHAR(150) NOT NULL,
  mode              VARCHAR(20) NOT NULL DEFAULT 'FBUS',
  service_type      VARCHAR(20) NOT NULL DEFAULT 'STANDARD',
  total_distance_km DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  base_fare_vnd     INT NOT NULL DEFAULT 7000,
  headway_mins      INT NOT NULL DEFAULT 15,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS route_stops (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id                UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  location_id             UUID NOT NULL REFERENCES locations(id),
  stop_order              INT NOT NULL CHECK (stop_order >= 1),
  distance_from_start_km  DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  estimated_offset_mins   INT NOT NULL DEFAULT 0,
  CONSTRAINT uq_route_stop_order UNIQUE (route_id, stop_order)
);

CREATE INDEX IF NOT EXISTS idx_route_stops_route_order ON route_stops (route_id, stop_order);
CREATE INDEX IF NOT EXISTS idx_route_stops_location ON route_stops (location_id);

-- 4. Extend trips (backward-compatible additive columns)
ALTER TABLE trips
  ADD COLUMN IF NOT EXISTS route_id UUID REFERENCES routes(id),
  ADD COLUMN IF NOT EXISTS vehicle_id UUID REFERENCES vehicles(id),
  ADD COLUMN IF NOT EXISTS vehicle_code VARCHAR(20),
  ADD COLUMN IF NOT EXISTS current_boarding_stop_order INT NOT NULL DEFAULT 1;

ALTER TABLE trips DROP CONSTRAINT IF EXISTS chk_different_locations;
ALTER TABLE trips
  ADD CONSTRAINT chk_different_locations CHECK (route_id IS NOT NULL OR origin_id <> destination_id);

CREATE INDEX IF NOT EXISTS idx_trips_route ON trips (route_id);

-- 5. Extend reservations with segment boarding/alighting info
ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS boarding_location_id UUID REFERENCES locations(id),
  ADD COLUMN IF NOT EXISTS alighting_location_id UUID REFERENCES locations(id),
  ADD COLUMN IF NOT EXISTS boarding_stop_order INT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS alighting_stop_order INT NOT NULL DEFAULT 2;

-- 6. Create trip_telemetry table (latest GPS ping per active trip)
CREATE TABLE IF NOT EXISTS trip_telemetry (
  trip_id            UUID PRIMARY KEY REFERENCES trips(id) ON DELETE CASCADE,
  vehicle_code       VARCHAR(20) NOT NULL,
  lat                DOUBLE PRECISION NOT NULL,
  lng                DOUBLE PRECISION NOT NULL,
  speed_kmh          DOUBLE PRECISION,
  fuel_level_pct     DOUBLE PRECISION,
  current_stop_order INT,
  heading_deg        DOUBLE PRECISION,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Seed 20 locations within 10-20km radius around FPTU Campus (idempotent)
UPDATE locations SET lat = 10.8783, lng = 106.8069 WHERE name = 'KTX Khu A';
UPDATE locations SET lat = 10.8822, lng = 106.7825 WHERE name = 'KTX Khu B';
UPDATE locations SET lat = 10.8428, lng = 106.8396 WHERE name = 'Vinhomes Grand Park';
UPDATE locations SET lat = 10.8411, lng = 106.8099 WHERE name = 'FPTU Campus';

INSERT INTO locations (name, kind, address_note, lat, lng, is_active)
VALUES
  -- 9 Metro Line 1 stations (Bến Thành <-> Suối Tiên)
  ('Ga Metro Bến Thành', 'METRO_STATION', 'Quận 1 - Ga đầu tuyến Metro Số 1', 10.7725, 106.6980, TRUE),
  ('Ga Metro Ba Son', 'METRO_STATION', 'Đường Tôn Đức Thắng, Quận 1', 10.7815, 106.7077, TRUE),
  ('Ga Metro Tân Cảng', 'METRO_STATION', 'Khu vực Vinhomes Central Park, Bình Thạnh', 10.7985, 106.7232, TRUE),
  ('Ga Metro Thảo Điền', 'METRO_STATION', 'Xa lộ Hà Nội, Thảo Điền, TP. Thủ Đức', 10.8037, 106.7336, TRUE),
  ('Ga Metro An Phú', 'METRO_STATION', 'Xa lộ Hà Nội, An Phú, TP. Thủ Đức', 10.8021, 106.7423, TRUE),
  ('Ga Metro Bình Thái', 'METRO_STATION', 'Ngã tư Bình Thái, TP. Thủ Đức', 10.8384, 106.7623, TRUE),
  ('Ga Metro Thủ Đức', 'METRO_STATION', 'Gần Ngã tư Thủ Đức, TP. Thủ Đức', 10.8465, 106.7718, TRUE),
  ('Ga Metro Khu CNC', 'METRO_STATION', 'Cổng Khu Công Nghệ Cao, Xa lộ Hà Nội', 10.8550, 106.7897, TRUE),
  ('Ga Metro Suối Tiên', 'METRO_STATION', 'Ga Đại học Quốc Gia / Suối Tiên', 10.8669, 106.8027, TRUE),
  -- 6 additional Pickup Points within 2-17km of FPTU Campus
  ('Chợ Tăng Nhơn Phú', 'PICKUP_POINT', 'Đường Lê Văn Việt, TP. Thủ Đức', 10.8419, 106.8240, TRUE),
  ('Vincom Thủ Đức', 'PICKUP_POINT', '216 Võ Văn Ngân, TP. Thủ Đức', 10.8505, 106.7652, TRUE),
  ('Ngã tư Thủ Đức', 'PICKUP_POINT', 'Giao lộ Võ Văn Ngân - Xa lộ Hà Nội', 10.8495, 106.7717, TRUE),
  ('Lê Văn Việt - Coopmart Q9', 'PICKUP_POINT', '191 Quang Trung / Lê Văn Việt, TP. Thủ Đức', 10.8454, 106.7945, TRUE),
  ('Gigamall Phạm Văn Đồng', 'PICKUP_POINT', '242 Phạm Văn Đồng, TP. Thủ Đức', 10.8276, 106.7218, TRUE),
  ('Ngã tư Hàng Xanh', 'PICKUP_POINT', 'Ngã tư Hàng Xanh, Bình Thạnh', 10.8012, 106.7114, TRUE),
  ('Công viên 23/9 (Quận 1)', 'PICKUP_POINT', 'Trạm xe buýt Công viên 23/9, Quận 1', 10.7695, 106.6929, TRUE)
ON CONFLICT (name) DO UPDATE
  SET lat = COALESCE(locations.lat, EXCLUDED.lat),
      lng = COALESCE(locations.lng, EXCLUDED.lng);

-- 8. Seed 10 heterogeneous vehicles (01-10)
INSERT INTO vehicles (vehicle_code, license_plate, capacity, avg_speed_kmh, fuel_cost_per_km, fuel_level_pct, is_active)
VALUES
  ('01', '51B-201.01', 45, 35.0, 4200, 96.0, TRUE),
  ('02', '51B-201.02', 45, 35.0, 4200, 92.0, TRUE),
  ('03', '51B-201.03', 45, 35.0, 4200, 88.0, TRUE),
  ('04', '51B-202.04', 29, 40.0, 3200, 94.0, TRUE),
  ('05', '51B-202.05', 29, 40.0, 3200, 90.0, TRUE),
  ('06', '51B-202.06', 29, 40.0, 3200, 85.0, TRUE),
  ('07', '51B-202.07', 29, 40.0, 3200, 91.0, TRUE),
  ('08', '51B-203.08', 16, 45.0, 2200, 97.0, TRUE),
  ('09', '51B-203.09', 16, 45.0, 2200, 95.0, TRUE),
  ('10', '51B-203.10', 16, 45.0, 2200, 100.0, TRUE)
ON CONFLICT (vehicle_code) DO NOTHING;

-- 9. Seed 12 F-BUS routes (6 Inbound + 6 Outbound, all anchored at FPTU Campus) + METRO-L1
INSERT INTO routes (code, name, mode, service_type, total_distance_km, base_fare_vnd, headway_mins, is_active)
VALUES
  ('FB-01-IN',  'Làng ĐH (KTX B - KTX A - Suối Tiên) -> FPTU', 'FBUS', 'STANDARD', 9.5,  7000, 15, TRUE),
  ('FB-01-OUT', 'FPTU -> Làng ĐH (Suối Tiên - KTX A - KTX B)', 'FBUS', 'STANDARD', 9.5,  7000, 15, TRUE),
  ('FB-01E-IN', 'Express KTX Khu A -> FPTU Campus',            'FBUS', 'EXPRESS',  4.5,  7000, 20, TRUE),
  ('FB-01E-OUT','Express FPTU Campus -> KTX Khu A',            'FBUS', 'EXPRESS',  4.5,  7000, 20, TRUE),
  ('FB-02-IN',  'Vinhomes Grand Park -> FPTU Campus',          'FBUS', 'STANDARD', 5.5,  7000, 15, TRUE),
  ('FB-02-OUT', 'FPTU Campus -> Vinhomes Grand Park',          'FBUS', 'STANDARD', 5.5,  7000, 15, TRUE),
  ('FB-03-IN',  'Vincom Thủ Đức - Lê Văn Việt -> FPTU',        'FBUS', 'STANDARD', 7.5,  7000, 15, TRUE),
  ('FB-03-OUT', 'FPTU -> Lê Văn Việt - Vincom Thủ Đức',        'FBUS', 'STANDARD', 7.5,  7000, 15, TRUE),
  ('FB-04-IN',  'Feeder Ga Metro Khu CNC -> FPTU Campus',      'FBUS', 'FEEDER',   3.5,  7000, 10, TRUE),
  ('FB-04-OUT', 'Feeder FPTU Campus -> Ga Metro Khu CNC',      'FBUS', 'FEEDER',   3.5,  7000, 10, TRUE),
  ('FB-05-IN',  'Quận 1 - Hàng Xanh - Gigamall -> FPTU',       'FBUS', 'STANDARD', 17.5, 7000, 30, TRUE),
  ('FB-05-OUT', 'FPTU -> Gigamall - Hàng Xanh - Quận 1',       'FBUS', 'STANDARD', 17.5, 7000, 30, TRUE),
  ('METRO-L1',  'Metro Tuyến 1 (Bến Thành <-> Suối Tiên)',     'METRO','METRO',    19.7, 12000,10, TRUE)
ON CONFLICT (code) DO NOTHING;

-- 10. Seed ordered route_stops for every route
WITH stop_defs (route_code, stop_order, loc_name, dist_km, offset_mins) AS (
  VALUES
    -- FB-01-IN / OUT
    ('FB-01-IN',  1, 'KTX Khu B', 0.0, 0),
    ('FB-01-IN',  2, 'KTX Khu A', 3.1, 8),
    ('FB-01-IN',  3, 'Ga Metro Suối Tiên', 5.2, 14),
    ('FB-01-IN',  4, 'FPTU Campus', 9.5, 24),
    ('FB-01-OUT', 1, 'FPTU Campus', 0.0, 0),
    ('FB-01-OUT', 2, 'Ga Metro Suối Tiên', 4.3, 10),
    ('FB-01-OUT', 3, 'KTX Khu A', 6.4, 16),
    ('FB-01-OUT', 4, 'KTX Khu B', 9.5, 24),
    -- FB-01E-IN / OUT (Express)
    ('FB-01E-IN', 1, 'KTX Khu A', 0.0, 0),
    ('FB-01E-IN', 2, 'FPTU Campus', 4.5, 9),
    ('FB-01E-OUT',1, 'FPTU Campus', 0.0, 0),
    ('FB-01E-OUT',2, 'KTX Khu A', 4.5, 9),
    -- FB-02-IN / OUT
    ('FB-02-IN',  1, 'Vinhomes Grand Park', 0.0, 0),
    ('FB-02-IN',  2, 'Chợ Tăng Nhơn Phú', 2.4, 6),
    ('FB-02-IN',  3, 'FPTU Campus', 5.5, 14),
    ('FB-02-OUT', 1, 'FPTU Campus', 0.0, 0),
    ('FB-02-OUT', 2, 'Chợ Tăng Nhơn Phú', 3.1, 8),
    ('FB-02-OUT', 3, 'Vinhomes Grand Park', 5.5, 14),
    -- FB-03-IN / OUT
    ('FB-03-IN',  1, 'Vincom Thủ Đức', 0.0, 0),
    ('FB-03-IN',  2, 'Ngã tư Thủ Đức', 1.2, 4),
    ('FB-03-IN',  3, 'Lê Văn Việt - Coopmart Q9', 3.8, 11),
    ('FB-03-IN',  4, 'Ga Metro Khu CNC', 5.4, 16),
    ('FB-03-IN',  5, 'FPTU Campus', 7.5, 22),
    ('FB-03-OUT', 1, 'FPTU Campus', 0.0, 0),
    ('FB-03-OUT', 2, 'Ga Metro Khu CNC', 2.1, 6),
    ('FB-03-OUT', 3, 'Lê Văn Việt - Coopmart Q9', 3.7, 11),
    ('FB-03-OUT', 4, 'Ngã tư Thủ Đức', 6.3, 18),
    ('FB-03-OUT', 5, 'Vincom Thủ Đức', 7.5, 22),
    -- FB-04-IN / OUT (Feeder Metro)
    ('FB-04-IN',  1, 'Ga Metro Khu CNC', 0.0, 0),
    ('FB-04-IN',  2, 'FPTU Campus', 3.5, 7),
    ('FB-04-OUT', 1, 'FPTU Campus', 0.0, 0),
    ('FB-04-OUT', 2, 'Ga Metro Khu CNC', 3.5, 7),
    -- FB-05-IN / OUT (Q1 - Bình Thạnh - Thủ Đức - FPTU)
    ('FB-05-IN',  1, 'Công viên 23/9 (Quận 1)', 0.0, 0),
    ('FB-05-IN',  2, 'Ngã tư Hàng Xanh', 4.6, 15),
    ('FB-05-IN',  3, 'Gigamall Phạm Văn Đồng', 8.9, 26),
    ('FB-05-IN',  4, 'Ngã tư Thủ Đức', 13.8, 39),
    ('FB-05-IN',  5, 'FPTU Campus', 17.5, 50),
    ('FB-05-OUT', 1, 'FPTU Campus', 0.0, 0),
    ('FB-05-OUT', 2, 'Ngã tư Thủ Đức', 3.7, 11),
    ('FB-05-OUT', 3, 'Gigamall Phạm Văn Đồng', 8.6, 24),
    ('FB-05-OUT', 4, 'Ngã tư Hàng Xanh', 12.9, 35),
    ('FB-05-OUT', 5, 'Công viên 23/9 (Quận 1)', 17.5, 50),
    -- METRO-L1 (9 stations)
    ('METRO-L1',  1, 'Ga Metro Bến Thành', 0.0, 0),
    ('METRO-L1',  2, 'Ga Metro Ba Son', 2.0, 3),
    ('METRO-L1',  3, 'Ga Metro Tân Cảng', 4.7, 7),
    ('METRO-L1',  4, 'Ga Metro Thảo Điền', 6.1, 10),
    ('METRO-L1',  5, 'Ga Metro An Phú', 7.3, 12),
    ('METRO-L1',  6, 'Ga Metro Bình Thái', 11.4, 18),
    ('METRO-L1',  7, 'Ga Metro Thủ Đức', 13.0, 21),
    ('METRO-L1',  8, 'Ga Metro Khu CNC', 15.6, 25),
    ('METRO-L1',  9, 'Ga Metro Suối Tiên', 17.8, 29)
)
INSERT INTO route_stops (route_id, location_id, stop_order, distance_from_start_km, estimated_offset_mins)
SELECT r.id, l.id, sd.stop_order, sd.dist_km, sd.offset_mins
FROM stop_defs sd
JOIN routes r ON r.code = sd.route_code
JOIN locations l ON l.name = sd.loc_name
ON CONFLICT (route_id, stop_order) DO NOTHING;

-- 11. Seed 24 OPEN multi-stop trips across today & tomorrow (idempotent)
WITH trip_defs (id, route_code, vehicle_code, day_offset, dep_time) AS (
  VALUES
    ('30000000-0000-0000-0000-000000000001'::UUID, 'FB-01-IN',   '01', 0, TIME '20:30'),
    ('30000000-0000-0000-0000-000000000002'::UUID, 'FB-02-IN',   '04', 0, TIME '20:45'),
    ('30000000-0000-0000-0000-000000000003'::UUID, 'FB-03-IN',   '05', 0, TIME '21:00'),
    ('30000000-0000-0000-0000-000000000004'::UUID, 'FB-04-IN',   '08', 0, TIME '21:15'),
    ('30000000-0000-0000-0000-000000000005'::UUID, 'FB-05-IN',   '03', 0, TIME '21:30'),
    ('30000000-0000-0000-0000-000000000006'::UUID, 'FB-01E-IN',  '09', 0, TIME '21:45'),
    -- Tomorrow morning inbound
    ('30000000-0000-0000-0000-000000000007'::UUID, 'FB-01-IN',   '01', 1, TIME '06:45'),
    ('30000000-0000-0000-0000-000000000008'::UUID, 'FB-01-IN',   '02', 1, TIME '07:15'),
    ('30000000-0000-0000-0000-000000000009'::UUID, 'FB-01E-IN',  '08', 1, TIME '07:00'),
    ('30000000-0000-0000-0000-000000000010'::UUID, 'FB-02-IN',   '04', 1, TIME '07:00'),
    ('30000000-0000-0000-0000-000000000011'::UUID, 'FB-02-IN',   '05', 1, TIME '07:30'),
    ('30000000-0000-0000-0000-000000000012'::UUID, 'FB-03-IN',   '06', 1, TIME '06:50'),
    ('30000000-0000-0000-0000-000000000013'::UUID, 'FB-03-IN',   '07', 1, TIME '07:20'),
    ('30000000-0000-0000-0000-000000000014'::UUID, 'FB-04-IN',   '09', 1, TIME '07:10'),
    ('30000000-0000-0000-0000-000000000015'::UUID, 'FB-04-IN',   '10', 1, TIME '07:30'),
    ('30000000-0000-0000-0000-000000000016'::UUID, 'FB-05-IN',   '03', 1, TIME '06:40'),
    -- Tomorrow noon & afternoon outbound
    ('30000000-0000-0000-0000-000000000017'::UUID, 'FB-01-OUT',  '01', 1, TIME '12:30'),
    ('30000000-0000-0000-0000-000000000018'::UUID, 'FB-04-OUT',  '08', 1, TIME '12:35'),
    ('30000000-0000-0000-0000-000000000019'::UUID, 'FB-01-OUT',  '02', 1, TIME '16:45'),
    ('30000000-0000-0000-0000-000000000020'::UUID, 'FB-01E-OUT', '09', 1, TIME '16:50'),
    ('30000000-0000-0000-0000-000000000021'::UUID, 'FB-02-OUT',  '04', 1, TIME '16:45'),
    ('30000000-0000-0000-0000-000000000022'::UUID, 'FB-03-OUT',  '06', 1, TIME '17:00'),
    ('30000000-0000-0000-0000-000000000023'::UUID, 'FB-04-OUT',  '10', 1, TIME '17:05'),
    ('30000000-0000-0000-0000-000000000024'::UUID, 'FB-05-OUT',  '03', 1, TIME '17:15')
)
INSERT INTO trips (id, origin_id, destination_id, route_id, vehicle_id, vehicle_code, departure_time, capacity, status)
SELECT
  td.id,
  first_stop.location_id,
  last_stop.location_id,
  r.id,
  v.id,
  v.vehicle_code,
  ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE + td.day_offset + td.dep_time) AT TIME ZONE 'Asia/Ho_Chi_Minh',
  v.capacity,
  'OPEN'::trip_status
FROM trip_defs td
JOIN routes r ON r.code = td.route_code
JOIN vehicles v ON v.vehicle_code = td.vehicle_code
JOIN route_stops first_stop ON first_stop.route_id = r.id AND first_stop.stop_order = 1
JOIN route_stops last_stop ON last_stop.route_id = r.id
  AND last_stop.stop_order = (SELECT MAX(rs.stop_order) FROM route_stops rs WHERE rs.route_id = r.id)
ON CONFLICT (id) DO NOTHING;

-- Backfill vehicle_code on legacy demo trips for telemetry compatibility
UPDATE trips SET vehicle_code = '01' WHERE vehicle_code IS NULL;
