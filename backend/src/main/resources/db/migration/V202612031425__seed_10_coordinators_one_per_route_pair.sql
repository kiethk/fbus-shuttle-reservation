-- Model A: 1 dedicated Coordinator per F-BUS route pair (IN/OUT) so each coordinator rides
-- and boards passengers across all stops on their assigned route without time-slot conflicts.

DO $$
DECLARE
    v_pwd_hash TEXT;
BEGIN
    SELECT password_hash INTO v_pwd_hash
    FROM users
    WHERE role = 'COORDINATOR'
    ORDER BY created_at ASC
    LIMIT 1;

    -- Fallback bcrypt hash for "Demo@123" if no coordinator exists yet
    IF v_pwd_hash IS NULL THEN
        v_pwd_hash := '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';
    END IF;

    INSERT INTO users (email, full_name, password_hash, role, email_verified, is_active)
    VALUES
        ('demo.coordinator01@fpt.edu.vn', 'ĐPV Tuyến FB-01 (KTX Khu B)',     v_pwd_hash, 'COORDINATOR', true, true),
        ('demo.coordinator02@fpt.edu.vn', 'ĐPV Tuyến FB-01E (Express)',      v_pwd_hash, 'COORDINATOR', true, true),
        ('demo.coordinator03@fpt.edu.vn', 'ĐPV Tuyến FB-02 (Thủ Đức)',       v_pwd_hash, 'COORDINATOR', true, true),
        ('demo.coordinator04@fpt.edu.vn', 'ĐPV Tuyến FB-03 (Bến Thành)',     v_pwd_hash, 'COORDINATOR', true, true),
        ('demo.coordinator05@fpt.edu.vn', 'ĐPV Tuyến FB-04 (Ga Metro CNC)',  v_pwd_hash, 'COORDINATOR', true, true),
        ('demo.coordinator06@fpt.edu.vn', 'ĐPV Tuyến FB-05 (Vinhomes GP)',   v_pwd_hash, 'COORDINATOR', true, true),
        ('demo.coordinator07@fpt.edu.vn', 'ĐPV Tuyến FB-06 (Quận 7)',        v_pwd_hash, 'COORDINATOR', true, true),
        ('demo.coordinator08@fpt.edu.vn', 'ĐPV Tuyến FB-07 (Gò Vấp)',        v_pwd_hash, 'COORDINATOR', true, true),
        ('demo.coordinator09@fpt.edu.vn', 'ĐPV Tuyến FB-08 (Bình Dương)',    v_pwd_hash, 'COORDINATOR', true, true),
        ('demo.coordinator10@fpt.edu.vn', 'ĐPV Tuyến FB-09 (Thảo Điền)',     v_pwd_hash, 'COORDINATOR', true, true)
    ON CONFLICT (email) DO NOTHING;

    -- Reset demo coordinator route assignments so each owns exactly 1 route pair (IN + OUT)
    DELETE FROM coordinator_routes
    WHERE coordinator_id IN (
        SELECT id FROM users
        WHERE email LIKE 'demo.coordinator%@fpt.edu.vn'
    );

    INSERT INTO coordinator_routes (coordinator_id, route_id)
    SELECT u.id, r.id
    FROM (VALUES
        ('demo.coordinator01@fpt.edu.vn', 'FB-01-IN'),  ('demo.coordinator01@fpt.edu.vn', 'FB-01-OUT'),
        ('demo.coordinator02@fpt.edu.vn', 'FB-01E-IN'), ('demo.coordinator02@fpt.edu.vn', 'FB-01E-OUT'),
        ('demo.coordinator03@fpt.edu.vn', 'FB-02-IN'),  ('demo.coordinator03@fpt.edu.vn', 'FB-02-OUT'),
        ('demo.coordinator04@fpt.edu.vn', 'FB-03-IN'),  ('demo.coordinator04@fpt.edu.vn', 'FB-03-OUT'),
        ('demo.coordinator05@fpt.edu.vn', 'FB-04-IN'),  ('demo.coordinator05@fpt.edu.vn', 'FB-04-OUT'),
        ('demo.coordinator06@fpt.edu.vn', 'FB-05-IN'),  ('demo.coordinator06@fpt.edu.vn', 'FB-05-OUT'),
        ('demo.coordinator07@fpt.edu.vn', 'FB-06-IN'),  ('demo.coordinator07@fpt.edu.vn', 'FB-06-OUT'),
        ('demo.coordinator08@fpt.edu.vn', 'FB-07-IN'),  ('demo.coordinator08@fpt.edu.vn', 'FB-07-OUT'),
        ('demo.coordinator09@fpt.edu.vn', 'FB-08-IN'),  ('demo.coordinator09@fpt.edu.vn', 'FB-08-OUT'),
        ('demo.coordinator10@fpt.edu.vn', 'FB-09-IN'),  ('demo.coordinator10@fpt.edu.vn', 'FB-09-OUT')
    ) AS m(email, route_code)
    JOIN users u ON u.email = m.email
    JOIN routes r ON r.code = m.route_code
    ON CONFLICT DO NOTHING;

    -- Also assign FB-04 Metro Feeder to kiethommi@gmail.com if present locally as COORDINATOR
    INSERT INTO coordinator_routes (coordinator_id, route_id)
    SELECT u.id, r.id
    FROM users u
    JOIN routes r ON r.code IN ('FB-04-IN', 'FB-04-OUT')
    WHERE u.email = 'kiethommi@gmail.com' AND u.role = 'COORDINATOR'
    ON CONFLICT DO NOTHING;
END $$;
