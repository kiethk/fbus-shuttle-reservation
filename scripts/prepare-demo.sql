-- Dynamic Demo Preparation Script for F-BUS
-- Safe & idempotent: run before any live presentation (local Postgres or Supabase).
-- 1. Marks all past OPEN trips today (< now() - 15 mins) as DEPARTED and expires stale waitlists.
-- 2. Creates/refreshes 2 live upcoming demo trips starting in NOW() + 5 minutes (inside [T-15p, T+60p]):
--    - FB-04-IN (Ga Metro Khu CNC -> FPTU Campus, Xe 17, 16 seats) with 6 CONFIRMED + 2 WAITLISTED
--    - FB-01-IN (KTX Khu B -> FPTU Campus, 4 stops, Xe 01, 45 seats) with 6 CONFIRMED across stops 1..3 + 2 WAITLISTED

DO $$
DECLARE
    v_now          TIMESTAMPTZ := now();
    v_demo_dep     TIMESTAMPTZ := date_trunc('minute', v_now) + interval '5 minutes';
    v_fb04_route   UUID;
    v_fb01_route   UUID;
    v_xe17         UUID;
    v_xe01         UUID;
    v_fb04_trip_id UUID := '99990000-0000-0000-0000-000000000004'::uuid;
    v_fb01_trip_id UUID := '99990000-0000-0000-0000-000000000001'::uuid;
    v_fb04_orig    UUID;
    v_fb04_dest    UUID;
    v_fb01_orig    UUID;
    v_fb01_dest    UUID;
    v_stu_ids      UUID[];
    v_pwd_hash     TEXT;
    i              INT;
BEGIN
    -- 1. Close all past OPEN trips (< now() - 15 minutes) cleanly
    UPDATE reservations r
    SET status = 'EXPIRED'
    FROM trips t
    WHERE r.trip_id = t.id
      AND t.status = 'OPEN'
      AND t.departure_time < (v_now - interval '15 minutes')
      AND r.status = 'WAITLISTED';

    UPDATE trips
    SET status = 'DEPARTED', updated_at = v_now
    WHERE status = 'OPEN'
      AND departure_time < (v_now - interval '15 minutes');

    -- 2. Ensure at least 8 active demo students exist for realistic boarding roster
    SELECT password_hash INTO v_pwd_hash
    FROM users
    WHERE role = 'STUDENT'
    ORDER BY created_at ASC
    LIMIT 1;
    IF v_pwd_hash IS NULL THEN
        v_pwd_hash := '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
    END IF;

    INSERT INTO users (email, full_name, student_id, password_hash, role, email_verified, is_active, wallet_balance)
    VALUES
        ('demo.sv01@fpt.edu.vn', 'Nguyễn Minh Anh',  'SE180101', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv02@fpt.edu.vn', 'Trần Quốc Bảo',    'SE180102', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv03@fpt.edu.vn', 'Lê Thị Cẩm Tú',    'SE180103', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv04@fpt.edu.vn', 'Phạm Hoàng Dũng',  'SE180104', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv05@fpt.edu.vn', 'Võ Ngọc Hà',       'SE180105', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv06@fpt.edu.vn', 'Đặng Tuấn Kiệt',   'SE180106', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv07@fpt.edu.vn', 'Bùi Khánh Linh',   'SE180107', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv08@fpt.edu.vn', 'Huỳnh Gia Minh',   'SE180108', v_pwd_hash, 'STUDENT', true, true, 50000)
    ON CONFLICT (email) DO NOTHING;

    SELECT ARRAY_AGG(id ORDER BY email) INTO v_stu_ids
    FROM users
    WHERE email LIKE 'demo.sv0%@fpt.edu.vn';

    -- 3. Lookup FB-04-IN & FB-01-IN routes and vehicles
    SELECT id INTO v_fb04_route FROM routes WHERE code = 'FB-04-IN' LIMIT 1;
    SELECT id INTO v_fb01_route FROM routes WHERE code = 'FB-01-IN' LIMIT 1;
    SELECT id INTO v_xe17 FROM vehicles WHERE vehicle_code = '17' LIMIT 1;
    SELECT id INTO v_xe01 FROM vehicles WHERE vehicle_code = '01' LIMIT 1;

    SELECT location_id INTO v_fb04_orig FROM route_stops WHERE route_id = v_fb04_route ORDER BY stop_order ASC LIMIT 1;
    SELECT location_id INTO v_fb04_dest FROM route_stops WHERE route_id = v_fb04_route ORDER BY stop_order DESC LIMIT 1;
    SELECT location_id INTO v_fb01_orig FROM route_stops WHERE route_id = v_fb01_route ORDER BY stop_order ASC LIMIT 1;
    SELECT location_id INTO v_fb01_dest FROM route_stops WHERE route_id = v_fb01_route ORDER BY stop_order DESC LIMIT 1;

    -- Clean previous live demo trip reservations if re-running script
    DELETE FROM notifications WHERE trip_id IN (v_fb04_trip_id, v_fb01_trip_id);
    DELETE FROM trip_telemetry WHERE trip_id IN (v_fb04_trip_id, v_fb01_trip_id);
    DELETE FROM reservations WHERE trip_id IN (v_fb04_trip_id, v_fb01_trip_id);
    DELETE FROM trips WHERE id IN (v_fb04_trip_id, v_fb01_trip_id);

    -- 4. Insert live upcoming FB-04-IN demo trip (NOW + 5 mins, 16 seats)
    IF v_fb04_route IS NOT NULL AND v_fb04_orig IS NOT NULL AND v_fb04_dest IS NOT NULL THEN
        INSERT INTO trips (id, origin_id, destination_id, route_id, vehicle_id, vehicle_code, departure_time, capacity, status, current_boarding_stop_order, waitlist_seq_counter)
        VALUES (v_fb04_trip_id, v_fb04_orig, v_fb04_dest, v_fb04_route, v_xe17, '17', v_demo_dep, 16, 'OPEN', 1, 2);

        FOR i IN 1..6 LOOP
            INSERT INTO reservations (trip_id, user_id, ticket_code, status, entry_type, booking_type, paid_amount, boarding_stop_order, alighting_stop_order)
            VALUES (v_fb04_trip_id, v_stu_ids[i], 'FBUS-D40' || i, 'CONFIRMED', 'BOOKED', 'PASS', 0, 1, 2);
        END LOOP;
        FOR i IN 7..8 LOOP
            INSERT INTO reservations (trip_id, user_id, ticket_code, status, entry_type, booking_type, paid_amount, waitlist_seq, boarding_stop_order, alighting_stop_order)
            VALUES (v_fb04_trip_id, v_stu_ids[i], 'FBUS-W40' || (i - 6), 'WAITLISTED', 'BOOKED', 'PASS', 0, (i - 6), 1, 2);
        END LOOP;
    END IF;

    -- 5. Insert live upcoming FB-01-IN multi-stop demo trip (NOW + 5 mins, 45 seats, passengers across stops 1..3)
    IF v_fb01_route IS NOT NULL AND v_fb01_orig IS NOT NULL AND v_fb01_dest IS NOT NULL THEN
        INSERT INTO trips (id, origin_id, destination_id, route_id, vehicle_id, vehicle_code, departure_time, capacity, status, current_boarding_stop_order, waitlist_seq_counter)
        VALUES (v_fb01_trip_id, v_fb01_orig, v_fb01_dest, v_fb01_route, v_xe01, '01', v_demo_dep, 45, 'OPEN', 1, 2);

        FOR i IN 1..6 LOOP
            INSERT INTO reservations (trip_id, user_id, ticket_code, status, entry_type, booking_type, paid_amount, boarding_stop_order, alighting_stop_order)
            VALUES (v_fb01_trip_id, v_stu_ids[i], 'FBUS-D10' || i, 'CONFIRMED', 'BOOKED', 'PASS', 0, ((i - 1) % 3) + 1, 4);
        END LOOP;
        FOR i IN 7..8 LOOP
            INSERT INTO reservations (trip_id, user_id, ticket_code, status, entry_type, booking_type, paid_amount, waitlist_seq, boarding_stop_order, alighting_stop_order)
            VALUES (v_fb01_trip_id, v_stu_ids[i], 'FBUS-W10' || (i - 6), 'WAITLISTED', 'BOOKED', 'PASS', 0, (i - 6), 1, 4);
        END LOOP;
    END IF;
END $$;

-- Print ready-to-scan demo tickets
SELECT
    r.code AS route,
    to_char(t.departure_time AT TIME ZONE 'Asia/Ho_Chi_Minh', 'HH24:MI') AS dep_vn,
    u.student_id,
    u.full_name,
    res.ticket_code,
    res.status,
    res.boarding_stop_order AS stop_no
FROM reservations res
JOIN trips t ON t.id = res.trip_id
JOIN routes r ON r.id = t.route_id
JOIN users u ON u.id = res.user_id
WHERE t.id IN ('99990000-0000-0000-0000-000000000004'::uuid, '99990000-0000-0000-0000-000000000001'::uuid)
ORDER BY r.code, res.status, res.boarding_stop_order, res.ticket_code;
