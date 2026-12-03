-- Coordinator-to-Route assignment mapping (M:N) so Admins can assign routes to Coordinators
-- and Coordinators can filter "Tuyến tôi phụ trách" on /coordinator while retaining substitute coverage.

CREATE TABLE IF NOT EXISTS coordinator_routes (
    coordinator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    route_id       UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (coordinator_id, route_id)
);

CREATE INDEX IF NOT EXISTS idx_coordinator_routes_coordinator ON coordinator_routes (coordinator_id);
CREATE INDEX IF NOT EXISTS idx_coordinator_routes_route ON coordinator_routes (route_id);

-- Seed default route assignments for the first existing COORDINATOR account (if present)
INSERT INTO coordinator_routes (coordinator_id, route_id)
SELECT u.id, r.id
FROM (
    SELECT id FROM users WHERE role = 'COORDINATOR' ORDER BY created_at ASC LIMIT 1
) u
JOIN routes r ON r.code IN ('FB-01-IN', 'FB-01-OUT', 'FB-04-IN', 'FB-04-OUT')
ON CONFLICT DO NOTHING;
