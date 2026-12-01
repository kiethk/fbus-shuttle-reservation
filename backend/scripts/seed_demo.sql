-- F-BUS Demo Seed Script (Standalone — NOT a Flyway migration)
-- Password for all seeded demo accounts: 123456

-- 1. Locations (4 standard locations)
INSERT INTO locations (id, name, kind, address_note, maps_url, is_active) VALUES
  ('11111111-1111-1111-1111-111111111101', 'KTX Khu A',       'PICKUP_POINT', 'Cổng chính đối diện nhà bảo vệ', 'https://maps.google.com/?q=10.8780,106.8062', true),
  ('11111111-1111-1111-1111-111111111102', 'KTX Khu B',       'PICKUP_POINT', 'Sảnh tòa B1 gần trạm xe buýt',   'https://maps.google.com/?q=10.8825,106.7825', true),
  ('11111111-1111-1111-1111-111111111103', 'Ngã tư Thủ Đức',  'PICKUP_POINT', 'Trạm chờ hướng về Khu CNC',      'https://maps.google.com/?q=10.8498,106.7740', true),
  ('11111111-1111-1111-1111-111111111104', 'FPTU Campus',     'CAMPUS',       'Cổng chính Trường ĐH FPT',       'https://maps.google.com/?q=10.8411,106.8099', true)
ON CONFLICT (name) DO NOTHING;

-- 2. Demo Coordinator & Students (password: 123456)
INSERT INTO users (id, student_id, email, full_name, role, strike_count, wallet_balance, locked_until, is_active, email_verified, password_hash) VALUES
  ('22222222-2222-2222-2222-222222222200', NULL,       'dpv1@fpt.edu.vn', 'Nguyễn Điều Phối', 'COORDINATOR', 0, 0,     NULL,                       true, true, crypt('123456', gen_salt('bf', 10))),
  ('22222222-2222-2222-2222-222222222201', 'SE180001', 'sv1@fpt.edu.vn',  'Trần Minh An',     'STUDENT',     0, 50000, NULL,                       true, true, crypt('123456', gen_salt('bf', 10))),
  ('22222222-2222-2222-2222-222222222202', 'SE180002', 'sv2@fpt.edu.vn',  'Lê Gia Bảo',       'STUDENT',     0, 0,     NULL,                       true, true, crypt('123456', gen_salt('bf', 10))),
  ('22222222-2222-2222-2222-222222222203', 'SE180003', 'sv3@fpt.edu.vn',  'Phạm Hoài Nam',    'STUDENT',     0, 20000, NULL,                       true, true, crypt('123456', gen_salt('bf', 10))),
  ('22222222-2222-2222-2222-222222222204', 'SE180004', 'sv4@fpt.edu.vn',  'Võ Thảo Vy',       'STUDENT',     0, 0,     NULL,                       true, true, crypt('123456', gen_salt('bf', 10))),
  ('22222222-2222-2222-2222-222222222205', 'SE180005', 'sv5@fpt.edu.vn',  'Đặng Quốc Cường',  'STUDENT',     2, 0,     NULL,                       true, true, crypt('123456', gen_salt('bf', 10))),
  ('22222222-2222-2222-2222-222222222206', 'SE180006', 'sv6@fpt.edu.vn',  'Huỳnh Ngọc Linh',  'STUDENT',     0, 0,     NOW() + INTERVAL '7 days',  true, true, crypt('123456', gen_salt('bf', 10)))
ON CONFLICT (email) DO NOTHING;

-- 3. Monthly Passes for SE180001 and SE180002
INSERT INTO monthly_passes (id, user_id, valid_from, valid_until) VALUES
  ('33333333-3333-3333-3333-333333333301', '22222222-2222-2222-2222-222222222201', NOW() - INTERVAL '2 days', NOW() + INTERVAL '28 days'),
  ('33333333-3333-3333-3333-333333333302', '22222222-2222-2222-2222-222222222202', NOW() - INTERVAL '5 days', NOW() + INTERVAL '25 days')
ON CONFLICT (id) DO NOTHING;

-- 4. Sample Trips (relative to NOW() so they are always bookable)
-- Trip 1: +2h, capacity 2, 1 CONFIRMED -> 1 last seat left!
-- Trip 2: +4h, capacity 1, 1 CONFIRMED + 1 WAITLISTED #1 -> full with waitlist!
-- Trip 3: +6h, capacity 30 -> 30 seats available
-- Trip 4: +1 day, capacity 30
-- Trip 5: +3 days, capacity 30 (tests single-trip >48h priority window)
INSERT INTO trips (id, origin_id, destination_id, departure_time, capacity, status, waitlist_seq_counter) VALUES
  ('44444444-4444-4444-4444-444444444401', '11111111-1111-1111-1111-111111111101', '11111111-1111-1111-1111-111111111104', NOW() + INTERVAL '2 hours',  2,  'OPEN', 0),
  ('44444444-4444-4444-4444-444444444402', '11111111-1111-1111-1111-111111111102', '11111111-1111-1111-1111-111111111104', NOW() + INTERVAL '4 hours',  1,  'OPEN', 1),
  ('44444444-4444-4444-4444-444444444403', '11111111-1111-1111-1111-111111111103', '11111111-1111-1111-1111-111111111104', NOW() + INTERVAL '6 hours',  30, 'OPEN', 0),
  ('44444444-4444-4444-4444-444444444404', '11111111-1111-1111-1111-111111111101', '11111111-1111-1111-1111-111111111104', NOW() + INTERVAL '1 day',    30, 'OPEN', 0),
  ('44444444-4444-4444-4444-444444444405', '11111111-1111-1111-1111-111111111101', '11111111-1111-1111-1111-111111111104', NOW() + INTERVAL '3 days',   30, 'OPEN', 0)
ON CONFLICT (id) DO NOTHING;

-- 5. Sample Reservations
INSERT INTO reservations (id, trip_id, user_id, ticket_code, status, entry_type, booking_type, waitlist_seq) VALUES
  ('55555555-5555-5555-5555-555555555501', '44444444-4444-4444-4444-444444444401', '22222222-2222-2222-2222-222222222202', 'FBUS-DEMO1', 'CONFIRMED',  'BOOKED', 'PASS', NULL),
  ('55555555-5555-5555-5555-555555555502', '44444444-4444-4444-4444-444444444402', '22222222-2222-2222-2222-222222222202', 'FBUS-DEMO2', 'CONFIRMED',  'BOOKED', 'PASS', NULL),
  ('55555555-5555-5555-5555-555555555503', '44444444-4444-4444-4444-444444444402', '22222222-2222-2222-2222-222222222201', 'FBUS-DEMO3', 'WAITLISTED', 'BOOKED', 'PASS', 1)
ON CONFLICT (ticket_code) DO NOTHING;

-- 6. Sample Notification for SE180001
INSERT INTO notifications (id, user_id, trip_id, type, title, message, is_read, email_sent) VALUES
  ('66666666-6666-6666-6666-666666666601', '22222222-2222-2222-2222-222222222201', '44444444-4444-4444-4444-444444444402', 'WAITLIST_WARN_60', 'Chào mừng đến với F-BUS', 'Bạn đang ở vị trí #1 hàng chờ cho chuyến KTX Khu B -> FPTU Campus.', false, false)
ON CONFLICT (id) DO NOTHING;
