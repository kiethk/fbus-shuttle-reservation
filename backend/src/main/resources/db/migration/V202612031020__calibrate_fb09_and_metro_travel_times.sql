-- Calibrate surface bus FB-09 (Xa lộ Hà Nội An Phú <-> FPTU) travel time to realistic 28 mins
-- and Metro Line 1 peak headway to 6 mins (avg wait 3 mins) so FASTEST from downtown Q1/Bình Thạnh
-- rides Metro straight to Ga Metro Khu CNC + FB-04 Feeder instead of alighting early at An Phú.

UPDATE route_stops
SET estimated_offset_mins = 35
WHERE route_id = (SELECT id FROM routes WHERE code = 'FB-09-IN')
  AND stop_order = 4;

UPDATE route_stops
SET estimated_offset_mins = 28
WHERE route_id = (SELECT id FROM routes WHERE code = 'FB-09-OUT')
  AND stop_order = 2;

UPDATE route_stops
SET estimated_offset_mins = 31
WHERE route_id = (SELECT id FROM routes WHERE code = 'FB-09-OUT')
  AND stop_order = 3;

UPDATE route_stops
SET estimated_offset_mins = 35
WHERE route_id = (SELECT id FROM routes WHERE code = 'FB-09-OUT')
  AND stop_order = 4;

UPDATE routes
SET headway_mins = 6
WHERE code = 'METRO-L1';
