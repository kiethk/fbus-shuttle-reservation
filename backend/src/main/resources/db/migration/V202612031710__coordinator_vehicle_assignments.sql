-- Switch Coordinator operational scope from Route-based to Vehicle-based (1 Coordinator = 1 Bus)
-- so a single coordinator can never be assigned two overlapping trips on different buses.

CREATE TABLE IF NOT EXISTS coordinator_vehicles (
    coordinator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_id     UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    assigned_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (coordinator_id, vehicle_id)
);

CREATE INDEX IF NOT EXISTS idx_coordinator_vehicles_coord ON coordinator_vehicles(coordinator_id);
CREATE INDEX IF NOT EXISTS idx_coordinator_vehicles_vehicle ON coordinator_vehicles(vehicle_id);

-- Seed 1:1 vehicle assignments for existing coordinators (idempotent)
WITH mapping(email, vehicle_code) AS (
    VALUES
        ('kiethommi@gmail.com',            '17'),
        ('demo.coordinator01@fpt.edu.vn',  '01'),
        ('demo.coordinator02@fpt.edu.vn',  '09'),
        ('demo.coordinator03@fpt.edu.vn',  '04'),
        ('demo.coordinator04@fpt.edu.vn',  '06'),
        ('demo.coordinator05@fpt.edu.vn',  '18'),
        ('demo.coordinator06@fpt.edu.vn',  '03'),
        ('demo.coordinator07@fpt.edu.vn',  '11'),
        ('demo.coordinator08@fpt.edu.vn',  '12'),
        ('demo.coordinator09@fpt.edu.vn',  '14'),
        ('demo.coordinator10@fpt.edu.vn',  '15')
)
INSERT INTO coordinator_vehicles (coordinator_id, vehicle_id)
SELECT u.id, v.id
FROM mapping m
JOIN users u ON lower(u.email) = lower(m.email) AND u.role = 'COORDINATOR'
JOIN vehicles v ON v.vehicle_code = m.vehicle_code
ON CONFLICT (coordinator_id, vehicle_id) DO NOTHING;
