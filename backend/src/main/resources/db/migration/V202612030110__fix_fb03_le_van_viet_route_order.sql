-- Fix FB-03-IN / FB-03-OUT stop order so the Lê Văn Việt route goes straight to FPTU Campus
-- instead of backtracking northwest to Ga Metro Khu CNC (which already has dedicated feeder FB-04).

DELETE FROM route_stops
WHERE route_id IN (SELECT id FROM routes WHERE code IN ('FB-03-IN', 'FB-03-OUT'));

WITH stop_defs (route_code, stop_order, loc_name, dist_km, offset_mins) AS (
  VALUES
    ('FB-03-IN',  1, 'Vincom Thủ Đức',             0.0,  0),
    ('FB-03-IN',  2, 'Ngã tư Thủ Đức',             1.2,  4),
    ('FB-03-IN',  3, 'Lê Văn Việt - Coopmart Q9',  3.8, 10),
    ('FB-03-IN',  4, 'FPTU Campus',                6.8, 18),
    ('FB-03-OUT', 1, 'FPTU Campus',                0.0,  0),
    ('FB-03-OUT', 2, 'Lê Văn Việt - Coopmart Q9',  3.0,  8),
    ('FB-03-OUT', 3, 'Ngã tư Thủ Đức',             5.6, 14),
    ('FB-03-OUT', 4, 'Vincom Thủ Đức',             6.8, 18)
)
INSERT INTO route_stops (route_id, location_id, stop_order, distance_from_start_km, estimated_offset_mins)
SELECT r.id, l.id, sd.stop_order, sd.dist_km, sd.offset_mins
FROM stop_defs sd
JOIN routes r ON r.code = sd.route_code
JOIN locations l ON l.name = sd.loc_name
ON CONFLICT (route_id, stop_order) DO NOTHING;

UPDATE routes
SET total_distance_km = 6.8
WHERE code IN ('FB-03-IN', 'FB-03-OUT');
