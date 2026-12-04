-- Dynamic Demo Preparation Script for F-BUS
-- Safe & idempotent: run before any live presentation (local Postgres or Supabase).
-- 1. Marks all past OPEN trips today (< now() - 15 mins) as DEPARTED and expires stale waitlists.
-- 2. Populates realistic BOARDED + NO_SHOW rosters on all today's DEPARTED FB-04 trips
--    and CONFIRMED bookings on upcoming FB-04 trips (so kiethommi@gmail.com has rich, live-looking data).
-- 3. Creates/refreshes 2 live upcoming demo trips starting in NOW() + 5 minutes (inside [T-15p, T+60p]):
--    - FB-04-IN (Ga Metro Khu CNC -> FPTU Campus, Xe 17, 16 seats) with 6 CONFIRMED + 2 WAITLISTED
--    - FB-01-IN (KTX Khu B -> FPTU Campus, 4 stops, Xe 01, 45 seats) with 6 CONFIRMED across stops 1..3 + 2 WAITLISTED

DO $$
DECLARE
    v_now          TIMESTAMPTZ := now();
    v_demo_dep     TIMESTAMPTZ := date_trunc('minute', v_now) + interval '5 minutes';
    v_today_start  TIMESTAMPTZ := date_trunc('day', v_now AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh';
    v_today_end    TIMESTAMPTZ := v_today_start + interval '1 day';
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
    v_trip_rec     RECORD;
    v_seq          INT := 0;
    v_boarded_cnt  INT;
    v_noshow_cnt   INT;
    v_upcoming_cnt INT;
    v_code_prefix  TEXT;
    v_demo_trip_ids UUID[] := ARRAY[]::UUID[];
    v_custom_user_ids UUID[] := ARRAY[]::UUID[];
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

    -- 1b. Remove ALL previously created demo trips (both fixed SQL demo IDs and Admin "Chuẩn bị chuyến demo" button trips)
    SELECT COALESCE(ARRAY_AGG(DISTINCT t.id), ARRAY[]::UUID[])
    INTO v_demo_trip_ids
    FROM trips t
    WHERE t.id IN (v_fb04_trip_id, v_fb01_trip_id)
       OR EXISTS (
           SELECT 1
           FROM audit_logs al
           WHERE al.action = 'PREPARE_DEMO'
             AND (
                 al.entity_id = t.id
                 OR al.new_data->>'fb04TripId' = t.id::text
                 OR al.new_data->>'fb01TripId' = t.id::text
             )
       )
       OR EXISTS (
           SELECT 1
           FROM reservations res
           WHERE res.trip_id = t.id
             AND (res.ticket_code LIKE 'DM-%' OR res.ticket_code LIKE 'DEMO-%')
       );

    IF COALESCE(array_length(v_demo_trip_ids, 1), 0) > 0 THEN
        PERFORM 1 FROM trips WHERE id = ANY(v_demo_trip_ids) FOR UPDATE;
        UPDATE trips SET parent_trip_id = NULL WHERE parent_trip_id = ANY(v_demo_trip_ids);
        UPDATE payment_transactions
        SET reservation_id = NULL
        WHERE reservation_id IN (SELECT id FROM reservations WHERE trip_id = ANY(v_demo_trip_ids));
        DELETE FROM trip_telemetry WHERE trip_id = ANY(v_demo_trip_ids);
        DELETE FROM reservations WHERE trip_id = ANY(v_demo_trip_ids);
        DELETE FROM audit_logs WHERE entity_type = 'trip' AND (entity_id = ANY(v_demo_trip_ids) OR action = 'PREPARE_DEMO');
        DELETE FROM notifications WHERE trip_id = ANY(v_demo_trip_ids);
        DELETE FROM trips WHERE id = ANY(v_demo_trip_ids);
    END IF;

    -- 2. Ensure 16 realistic active demo students exist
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
        ('demo.sv01@fpt.edu.vn', 'Nguyễn Minh Anh',   'SE180101', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv02@fpt.edu.vn', 'Trần Quốc Bảo',     'SE180102', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv03@fpt.edu.vn', 'Lê Thị Cẩm Tú',     'SE180103', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv04@fpt.edu.vn', 'Phạm Hoàng Dũng',   'SE180104', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv05@fpt.edu.vn', 'Võ Ngọc Hà',        'SE180105', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv06@fpt.edu.vn', 'Đặng Tuấn Kiệt',    'SE180106', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv07@fpt.edu.vn', 'Bùi Khánh Linh',    'SE180107', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv08@fpt.edu.vn', 'Huỳnh Gia Minh',    'SE180108', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv09@fpt.edu.vn', 'Đỗ Thanh Ngân',     'SE180109', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv10@fpt.edu.vn', 'Ngô Đức Phát',      'SE180110', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv11@fpt.edu.vn', 'Dương Thảo Quyên',  'SE180111', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv12@fpt.edu.vn', 'Lý Trung Sơn',      'SE180112', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv13@fpt.edu.vn', 'Hồ Phương Thảo',    'SE180113', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv14@fpt.edu.vn', 'Trịnh Nhật Uyên',   'SE180114', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv15@fpt.edu.vn', 'Mai Quang Vinh',    'SE180115', v_pwd_hash, 'STUDENT', true, true, 50000),
        ('demo.sv16@fpt.edu.vn', 'Phan Hải Yến',      'SE180116', v_pwd_hash, 'STUDENT', true, true, 50000)
    ON CONFLICT (email) DO NOTHING;

    SELECT ARRAY_AGG(id ORDER BY email) INTO v_stu_ids
    FROM users
    WHERE email LIKE 'demo.sv%@fpt.edu.vn';

    -- 2b. Ensure dedicated Demo Coordinator (demo.coordinator@fpt.edu.vn) owns both demo buses (Xe 17 & Xe 01) + spare (Xe 19, Xe 20)
    INSERT INTO users (email, full_name, password_hash, role, email_verified, is_active)
    VALUES ('demo.coordinator@fpt.edu.vn', 'ĐPV Demo (FB-04 & FB-01)', v_pwd_hash, 'COORDINATOR', true, true)
    ON CONFLICT (email) DO UPDATE
        SET role = 'COORDINATOR',
            email_verified = true,
            is_active = true;

    INSERT INTO coordinator_vehicles (coordinator_id, vehicle_id)
    SELECT u.id, v.id
    FROM users u
    JOIN vehicles v ON v.vehicle_code IN ('17', '01', '19', '20')
    WHERE lower(u.email) = 'demo.coordinator@fpt.edu.vn' AND u.role = 'COORDINATOR'
    ON CONFLICT DO NOTHING;

    -- 2c. Remove all manually registered / custom users (not seeded by migrations or demo.sv01..16)
    SELECT COALESCE(ARRAY_AGG(id), ARRAY[]::UUID[])
    INTO v_custom_user_ids
    FROM users
    WHERE lower(email) <> 'admin@fpt.edu.vn'
      AND lower(email) <> 'demo.backup@fpt.edu.vn'
      AND lower(email) NOT LIKE 'demo.student%@fpt.edu.vn'
      AND lower(email) NOT LIKE 'demo.coordinator%@fpt.edu.vn'
      AND lower(email) NOT LIKE 'demo.sv%@fpt.edu.vn';

    IF COALESCE(array_length(v_custom_user_ids, 1), 0) > 0 THEN
        UPDATE payment_transactions
        SET reservation_id = NULL
        WHERE reservation_id IN (SELECT id FROM reservations WHERE user_id = ANY(v_custom_user_ids));
        DELETE FROM payment_transactions WHERE user_id = ANY(v_custom_user_ids);
        DELETE FROM reservations WHERE user_id = ANY(v_custom_user_ids);
        DELETE FROM monthly_passes WHERE user_id = ANY(v_custom_user_ids);
        DELETE FROM notifications WHERE user_id = ANY(v_custom_user_ids);
        UPDATE strike_appeals SET reviewed_by = NULL WHERE reviewed_by = ANY(v_custom_user_ids);
        DELETE FROM strike_appeals WHERE user_id = ANY(v_custom_user_ids);
        DELETE FROM audit_logs WHERE actor_id = ANY(v_custom_user_ids);
        DELETE FROM users WHERE id = ANY(v_custom_user_ids);
    END IF;

    -- 3. Populate realistic BOARDED + NO_SHOW rosters on all today's DEPARTED FB-04 trips
    --    (so kiethommi@gmail.com sees rich historical occupancy & reconciliation tables)
    FOR v_trip_rec IN
        SELECT t.id, t.departure_time, t.capacity
        FROM trips t
        JOIN routes r ON r.id = t.route_id
        WHERE r.code IN ('FB-04-IN', 'FB-04-OUT')
          AND t.status = 'DEPARTED'
          AND t.departure_time >= v_today_start
          AND t.departure_time < v_today_end
          AND NOT EXISTS (SELECT 1 FROM reservations res WHERE res.trip_id = t.id)
        ORDER BY t.departure_time ASC
    LOOP
        v_seq := v_seq + 1;
        v_boarded_cnt := LEAST(v_trip_rec.capacity - 2, 11 + (v_seq % 4)); -- 11..14 boarded
        v_noshow_cnt  := 1 + (v_seq % 2);                                  -- 1..2 no-show
        v_code_prefix := 'FBUS-H' || lpad(v_seq::text, 2, '0');

        FOR i IN 1..v_boarded_cnt LOOP
            INSERT INTO reservations (
                trip_id, user_id, ticket_code, status, entry_type, booking_type,
                paid_amount, boarded_at, boarding_stop_order, alighting_stop_order
            )
            VALUES (
                v_trip_rec.id,
                v_stu_ids[i],
                v_code_prefix || lpad(i::text, 2, '0'),
                'BOARDED',
                CASE WHEN i = v_boarded_cnt THEN 'WALK_IN'::entry_type ELSE 'BOOKED'::entry_type END,
                CASE WHEN i % 3 = 0 THEN 'SINGLE_TRIP' ELSE 'PASS' END,
                CASE WHEN i % 3 = 0 THEN 7000 ELSE 0 END,
                v_trip_rec.departure_time - make_interval(mins => (12 - (i % 10))),
                1, 2
            )
            ON CONFLICT DO NOTHING;
        END LOOP;

        FOR i IN (v_boarded_cnt + 1)..LEAST(16, v_boarded_cnt + v_noshow_cnt) LOOP
            INSERT INTO reservations (
                trip_id, user_id, ticket_code, status, entry_type, booking_type,
                paid_amount, no_show_at, boarding_stop_order, alighting_stop_order
            )
            VALUES (
                v_trip_rec.id,
                v_stu_ids[i],
                v_code_prefix || 'N' || i::text,
                'NO_SHOW',
                'BOOKED',
                'PASS',
                0,
                v_trip_rec.departure_time + interval '2 minutes',
                1, 2
            )
            ON CONFLICT DO NOTHING;
        END LOOP;
    END LOOP;

    -- 4. Populate realistic CONFIRMED bookings on today's upcoming OPEN FB-04 trips
    FOR v_trip_rec IN
        SELECT t.id, t.departure_time, t.capacity
        FROM trips t
        JOIN routes r ON r.id = t.route_id
        WHERE r.code IN ('FB-04-IN', 'FB-04-OUT')
          AND t.status = 'OPEN'
          AND t.id NOT IN (v_fb04_trip_id, v_fb01_trip_id)
          AND t.departure_time >= v_now
          AND t.departure_time < v_today_end
          AND NOT EXISTS (SELECT 1 FROM reservations res WHERE res.trip_id = t.id)
        ORDER BY t.departure_time ASC
    LOOP
        v_seq := v_seq + 1;
        v_upcoming_cnt := LEAST(v_trip_rec.capacity - 2, 8 + (v_seq % 5)); -- 8..12 confirmed
        v_code_prefix  := 'FBUS-U' || lpad(v_seq::text, 2, '0');

        FOR i IN 1..v_upcoming_cnt LOOP
            INSERT INTO reservations (
                trip_id, user_id, ticket_code, status, entry_type, booking_type,
                paid_amount, boarding_stop_order, alighting_stop_order
            )
            VALUES (
                v_trip_rec.id,
                v_stu_ids[i],
                v_code_prefix || lpad(i::text, 2, '0'),
                'CONFIRMED',
                'BOOKED',
                CASE WHEN i % 3 = 0 THEN 'SINGLE_TRIP' ELSE 'PASS' END,
                CASE WHEN i % 3 = 0 THEN 7000 ELSE 0 END,
                1, 2
            )
            ON CONFLICT DO NOTHING;
        END LOOP;
    END LOOP;

    -- 5. Lookup FB-04-IN & FB-01-IN routes and vehicles for the live NOW + 5 mins demo trips
    SELECT id INTO v_fb04_route FROM routes WHERE code = 'FB-04-IN' LIMIT 1;
    SELECT id INTO v_fb01_route FROM routes WHERE code = 'FB-01-IN' LIMIT 1;
    SELECT id INTO v_xe17 FROM vehicles WHERE vehicle_code = '17' LIMIT 1;
    SELECT id INTO v_xe01 FROM vehicles WHERE vehicle_code = '01' LIMIT 1;

    SELECT location_id INTO v_fb04_orig FROM route_stops WHERE route_id = v_fb04_route ORDER BY stop_order ASC LIMIT 1;
    SELECT location_id INTO v_fb04_dest FROM route_stops WHERE route_id = v_fb04_route ORDER BY stop_order DESC LIMIT 1;
    SELECT location_id INTO v_fb01_orig FROM route_stops WHERE route_id = v_fb01_route ORDER BY stop_order ASC LIMIT 1;
    SELECT location_id INTO v_fb01_dest FROM route_stops WHERE route_id = v_fb01_route ORDER BY stop_order DESC LIMIT 1;

    PERFORM 1 FROM trips WHERE id IN (v_fb04_trip_id, v_fb01_trip_id) FOR UPDATE;
    DELETE FROM trip_telemetry WHERE trip_id IN (v_fb04_trip_id, v_fb01_trip_id);
    DELETE FROM reservations WHERE trip_id IN (v_fb04_trip_id, v_fb01_trip_id);
    DELETE FROM notifications WHERE trip_id IN (v_fb04_trip_id, v_fb01_trip_id);
    DELETE FROM trips WHERE id IN (v_fb04_trip_id, v_fb01_trip_id);

    -- Cancel any other OPEN trips on Xe 17 or Xe 01 in [now - 30m, now + 30m] so demo buses are strictly dedicated
    UPDATE reservations r
    SET status = 'CANCELLED', cancelled_at = v_now
    FROM trips t
    WHERE r.trip_id = t.id
      AND t.vehicle_code IN ('17', '01')
      AND t.status = 'OPEN'
      AND t.departure_time BETWEEN (v_now - interval '30 minutes') AND (v_now + interval '30 minutes')
      AND r.status IN ('CONFIRMED', 'WAITLISTED', 'PENDING_PAYMENT', 'BOARDED');

    UPDATE trips
    SET status = 'CANCELLED', updated_at = v_now
    WHERE vehicle_code IN ('17', '01')
      AND status = 'OPEN'
      AND departure_time BETWEEN (v_now - interval '30 minutes') AND (v_now + interval '30 minutes');

    -- 6. Insert live upcoming FB-04-IN demo trip (NOW + 5 mins, 16 seats: 4 BOARDED + 6 CONFIRMED + 2 WAITLISTED)
    IF v_fb04_route IS NOT NULL AND v_fb04_orig IS NOT NULL AND v_fb04_dest IS NOT NULL THEN
        INSERT INTO trips (id, origin_id, destination_id, route_id, vehicle_id, vehicle_code, departure_time, capacity, status, current_boarding_stop_order, waitlist_seq_counter)
        VALUES (v_fb04_trip_id, v_fb04_orig, v_fb04_dest, v_fb04_route, v_xe17, '17', v_demo_dep, 16, 'OPEN', 1, 2);

        FOR i IN 1..4 LOOP
            INSERT INTO reservations (trip_id, user_id, ticket_code, status, entry_type, booking_type, paid_amount, boarded_at, boarding_stop_order, alighting_stop_order)
            VALUES (v_fb04_trip_id, v_stu_ids[i], 'FBUS-D40' || i, 'BOARDED', 'BOOKED', 'PASS', 0, v_now - make_interval(mins => (5 - i)), 1, 2);
        END LOOP;
        FOR i IN 5..10 LOOP
            INSERT INTO reservations (trip_id, user_id, ticket_code, status, entry_type, booking_type, paid_amount, boarding_stop_order, alighting_stop_order)
            VALUES (v_fb04_trip_id, v_stu_ids[i], 'FBUS-D4' || lpad(i::text, 2, '0'), 'CONFIRMED', 'BOOKED', CASE WHEN i % 2 = 0 THEN 'SINGLE_TRIP' ELSE 'PASS' END, CASE WHEN i % 2 = 0 THEN 7000 ELSE 0 END, 1, 2);
        END LOOP;
        FOR i IN 11..12 LOOP
            INSERT INTO reservations (trip_id, user_id, ticket_code, status, entry_type, booking_type, paid_amount, waitlist_seq, boarding_stop_order, alighting_stop_order)
            VALUES (v_fb04_trip_id, v_stu_ids[i], 'FBUS-W40' || (i - 10), 'WAITLISTED', 'BOOKED', 'PASS', 0, (i - 10), 1, 2);
        END LOOP;
    END IF;

    -- 7. Insert live upcoming FB-01-IN multi-stop demo trip (NOW + 5 mins, 45 seats, passengers across stops 1..3)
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

-- Print ready-to-scan demo tickets for the live NOW + 5 mins trips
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
