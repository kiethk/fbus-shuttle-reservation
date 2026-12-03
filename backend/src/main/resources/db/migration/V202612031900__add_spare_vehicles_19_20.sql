-- Add 2 dedicated spare/backup vehicles (Xe 19 = 45 seats, Xe 20 = 29 seats)
-- plus a dedicated backup Coordinator account so surge/extra trips always have free vehicles.

INSERT INTO vehicles (vehicle_code, license_plate, capacity, avg_speed_kmh, fuel_cost_per_km, fuel_level_pct, is_active)
VALUES
    ('19', '51B-203.19', 45, 38.0, 4200, 98.0, TRUE),
    ('20', '51B-203.20', 29, 40.0, 3200, 98.0, TRUE)
ON CONFLICT (vehicle_code) DO NOTHING;

DO $$
DECLARE
    v_pwd_hash TEXT;
BEGIN
    SELECT password_hash INTO v_pwd_hash
    FROM users
    WHERE role = 'COORDINATOR'
    ORDER BY created_at ASC
    LIMIT 1;

    IF v_pwd_hash IS NULL THEN
        v_pwd_hash := '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
    END IF;

    INSERT INTO users (email, full_name, password_hash, role, email_verified, is_active)
    VALUES ('demo.backup@fpt.edu.vn', 'ĐPV Dự phòng (Xe 19 & Xe 20)', v_pwd_hash, 'COORDINATOR', true, true)
    ON CONFLICT (email) DO NOTHING;

    INSERT INTO coordinator_vehicles (coordinator_id, vehicle_id)
    SELECT u.id, v.id
    FROM users u
    JOIN vehicles v ON v.vehicle_code IN ('19', '20')
    WHERE u.email = 'demo.backup@fpt.edu.vn' AND u.role = 'COORDINATOR'
    ON CONFLICT DO NOTHING;

    -- Also allow demo coordinator kiethommi@gmail.com to operate spare Xe 19 if a backup/extra trip is dispatched on stage
    INSERT INTO coordinator_vehicles (coordinator_id, vehicle_id)
    SELECT u.id, v.id
    FROM users u
    JOIN vehicles v ON v.vehicle_code = '19'
    WHERE lower(u.email) = 'kiethommi@gmail.com' AND u.role = 'COORDINATOR'
    ON CONFLICT DO NOTHING;
END $$;
