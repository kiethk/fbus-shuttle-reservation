-- Ensure a single dedicated Demo Coordinator account exists and owns both demo buses (Xe 17, Xe 01)
-- as well as spare buses (Xe 19, Xe 20) so one account can operate both demo routes (FB-04-IN & FB-01-IN).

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
END $$;
