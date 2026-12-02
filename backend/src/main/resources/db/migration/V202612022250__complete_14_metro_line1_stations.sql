-- Complete all 14 official stations of HCMC Metro Line 1 (Bến Thành <-> Bến xe Suối Tiên)
-- 1. Rename existing station #13 at 10.8662985, 106.8012008 to its official name
UPDATE locations
SET name = 'Ga Metro Đại học Quốc Gia',
    address_note = 'Đối diện Khu du lịch Suối Tiên / Đại học Quốc Gia TP.HCM',
    lat = 10.8662985,
    lng = 106.8012008
WHERE name = 'Ga Metro Suối Tiên';

-- 2. Insert the 5 missing stations with exact OpenStreetMap coordinates
INSERT INTO locations (name, kind, address_note, lat, lng, is_active)
VALUES
  ('Ga Metro Nhà Hát Thành Phố', 'METRO_STATION', 'Công trường Lam Sơn, Quận 1', 10.7753030, 106.7020679, TRUE),
  ('Ga Metro Công viên Văn Thánh', 'METRO_STATION', 'Đường Điện Biên Phủ, Bình Thạnh', 10.7960548, 106.7155056, TRUE),
  ('Ga Metro Rạch Chiếc', 'METRO_STATION', 'Xa lộ Hà Nội, gần Cầu Rạch Chiếc, TP. Thủ Đức', 10.8085535, 106.7552770, TRUE),
  ('Ga Metro Phước Long', 'METRO_STATION', 'Xa lộ Hà Nội, Phường Phước Long A, TP. Thủ Đức', 10.8214350, 106.7581850, TRUE),
  ('Ga Metro Bến xe Suối Tiên', 'METRO_STATION', 'Bến xe Miền Đông mới, ga cuối Metro Số 1', 10.8795447, 106.8140929, TRUE)
ON CONFLICT (name) DO UPDATE
  SET lat = EXCLUDED.lat,
      lng = EXCLUDED.lng,
      address_note = EXCLUDED.address_note;

-- 3. Rebuild METRO-L1 route_stops with all 14 official stations in order
DELETE FROM route_stops
WHERE route_id = (SELECT id FROM routes WHERE code = 'METRO-L1');

WITH metro_stops (stop_order, loc_name, dist_km, offset_mins) AS (
  VALUES
    (1,  'Ga Metro Bến Thành',          0.0,  0),
    (2,  'Ga Metro Nhà Hát Thành Phố',  0.7,  2),
    (3,  'Ga Metro Ba Son',             1.7,  4),
    (4,  'Ga Metro Công viên Văn Thánh',3.6,  7),
    (5,  'Ga Metro Tân Cảng',           4.6,  9),
    (6,  'Ga Metro Thảo Điền',          5.8,  11),
    (7,  'Ga Metro An Phú',             6.8,  13),
    (8,  'Ga Metro Rạch Chiếc',         8.5,  16),
    (9,  'Ga Metro Phước Long',         10.0, 18),
    (10, 'Ga Metro Bình Thái',          11.4, 20),
    (11, 'Ga Metro Thủ Đức',            13.2, 23),
    (12, 'Ga Metro Khu CNC',            15.6, 26),
    (13, 'Ga Metro Đại học Quốc Gia',   17.2, 29),
    (14, 'Ga Metro Bến xe Suối Tiên',   19.7, 32)
)
INSERT INTO route_stops (route_id, location_id, stop_order, distance_from_start_km, estimated_offset_mins)
SELECT r.id, l.id, ms.stop_order, ms.dist_km, ms.offset_mins
FROM metro_stops ms
JOIN routes r ON r.code = 'METRO-L1'
JOIN locations l ON l.name = ms.loc_name
ON CONFLICT (route_id, stop_order) DO NOTHING;
