-- Seed default ADMIN account
INSERT INTO users (student_id, email, full_name, role, is_active)
VALUES (NULL, 'admin@fpt.edu.vn', 'F-BUS Admin', 'ADMIN', true)
ON CONFLICT (email) DO NOTHING;
