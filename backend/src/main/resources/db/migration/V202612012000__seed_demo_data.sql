-- Demo accounts use Demo@123. The default admin account is seeded separately.
INSERT INTO users (
  student_id, email, full_name, role, strike_count, locked_until,
  is_active, password_hash, email_verified
)
SELECT
  'DM' || LPAD(student_no::TEXT, 6, '0'),
  'demo.student' || LPAD(student_no::TEXT, 2, '0') || '@fpt.edu.vn',
  'Demo Student ' || LPAD(student_no::TEXT, 2, '0'),
  'STUDENT',
  CASE WHEN student_no = 29 THEN 2 ELSE 0 END,
  CASE WHEN student_no = 30 THEN NOW() + INTERVAL '7 days' ELSE NULL END,
  TRUE,
  crypt('Demo@123', gen_salt('bf', 10)),
  TRUE
FROM GENERATE_SERIES(1, 30) AS students(student_no)
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (email, full_name, role, is_active, password_hash, email_verified)
VALUES
  ('demo.coordinator01@fpt.edu.vn', 'Demo Coordinator 01', 'COORDINATOR', TRUE, crypt('Demo@123', gen_salt('bf', 10)), TRUE),
  ('demo.coordinator02@fpt.edu.vn', 'Demo Coordinator 02', 'COORDINATOR', TRUE, crypt('Demo@123', gen_salt('bf', 10)), TRUE)
ON CONFLICT (email) DO NOTHING;

INSERT INTO monthly_passes (user_id, valid_from, valid_until)
SELECT
  u.id,
  CASE WHEN u.student_id = 'DM000011'
       THEN NOW() - INTERVAL '60 days'
       ELSE NOW() - INTERVAL '15 days'
  END,
  CASE WHEN u.student_id = 'DM000011'
       THEN NOW() - INTERVAL '30 days'
       ELSE NOW() + INTERVAL '15 days'
  END
FROM users u
WHERE u.student_id BETWEEN 'DM000001' AND 'DM000030'
  AND NOT EXISTS (SELECT 1 FROM monthly_passes p WHERE p.user_id = u.id);

INSERT INTO locations (id, name, kind, address_note, maps_url, is_active)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'KTX Khu A', 'PICKUP_POINT', 'Cổng chính KTX Khu A', NULL, TRUE),
  ('10000000-0000-0000-0000-000000000002', 'KTX Khu B', 'PICKUP_POINT', 'Sảnh đón xe KTX Khu B', NULL, TRUE),
  ('10000000-0000-0000-0000-000000000003', 'Vinhomes Grand Park', 'PICKUP_POINT', 'Trạm xe buýt Vinhomes Grand Park', NULL, TRUE),
  ('10000000-0000-0000-0000-000000000004', 'FPTU Campus', 'CAMPUS', 'Đại học FPT', NULL, TRUE)
ON CONFLICT (name) DO NOTHING;

WITH demo_schedule (
  id, origin_name, destination_name, day_offset, departure_time,
  capacity, status, waitlist_seq_counter
) AS (
  VALUES
    ('20000000-0000-0000-0000-000000000001'::UUID, 'KTX Khu A', 'FPTU Campus', 1, TIME '07:00', 30, 'OPEN'::trip_status, 0),
    ('20000000-0000-0000-0000-000000000002'::UUID, 'KTX Khu B', 'FPTU Campus', 1, TIME '08:00', 5, 'OPEN'::trip_status, 2),
    ('20000000-0000-0000-0000-000000000003'::UUID, 'Vinhomes Grand Park', 'FPTU Campus', 1, TIME '09:00', 30, 'OPEN'::trip_status, 0),
    ('20000000-0000-0000-0000-000000000004'::UUID, 'KTX Khu A', 'FPTU Campus', 1, TIME '16:00', 30, 'OPEN'::trip_status, 0),
    ('20000000-0000-0000-0000-000000000005'::UUID, 'KTX Khu B', 'FPTU Campus', 2, TIME '07:00', 30, 'OPEN'::trip_status, 0),
    ('20000000-0000-0000-0000-000000000006'::UUID, 'Vinhomes Grand Park', 'FPTU Campus', 2, TIME '08:30', 30, 'OPEN'::trip_status, 0),
    ('20000000-0000-0000-0000-000000000007'::UUID, 'KTX Khu A', 'FPTU Campus', 2, TIME '17:00', 30, 'OPEN'::trip_status, 0),
    ('20000000-0000-0000-0000-000000000008'::UUID, 'KTX Khu B', 'FPTU Campus', 3, TIME '07:30', 30, 'CANCELLED'::trip_status, 0)
)
INSERT INTO trips (
  id, origin_id, destination_id, departure_time, capacity, status, waitlist_seq_counter
)
SELECT
  s.id,
  origin.id,
  destination.id,
  ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE
    + s.day_offset + s.departure_time) AT TIME ZONE 'Asia/Ho_Chi_Minh',
  s.capacity,
  s.status,
  s.waitlist_seq_counter
FROM demo_schedule s
JOIN locations origin ON origin.name = s.origin_name
JOIN locations destination ON destination.name = s.destination_name
ON CONFLICT (id) DO NOTHING;

INSERT INTO reservations (trip_id, user_id, ticket_code, status, entry_type)
SELECT
  '20000000-0000-0000-0000-000000000001'::UUID,
  u.id,
  'FBUS-D' || LPAD(student_no::TEXT, 4, '0'),
  'CONFIRMED',
  'BOOKED'
FROM GENERATE_SERIES(1, 30) AS students(student_no)
JOIN users u ON u.student_id = 'DM' || LPAD(student_no::TEXT, 6, '0')
WHERE student_no <> 11
ON CONFLICT (ticket_code) DO NOTHING;

INSERT INTO reservations (trip_id, user_id, ticket_code, status, entry_type, waitlist_seq)
SELECT
  '20000000-0000-0000-0000-000000000002'::UUID,
  u.id,
  CASE WHEN student_no <= 5
       THEN 'FBUS-E' || LPAD(student_no::TEXT, 4, '0')
       ELSE 'FBUS-W' || LPAD((student_no - 5)::TEXT, 4, '0')
  END,
  CASE
    WHEN student_no <= 5 THEN 'CONFIRMED'::reservation_status
    ELSE 'WAITLISTED'::reservation_status
  END,
  'BOOKED'::entry_type,
  CASE WHEN student_no <= 5 THEN NULL ELSE student_no - 5 END
FROM GENERATE_SERIES(1, 7) AS students(student_no)
JOIN users u ON u.student_id = 'DM' || LPAD(student_no::TEXT, 6, '0')
ON CONFLICT (ticket_code) DO NOTHING;
