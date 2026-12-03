-- Extend trip_telemetry with explicit simulation status, dispatch phase, OSRM progress, and dwell state
-- All columns are nullable for full backward compatibility with legacy 8-field telemetry pings.
ALTER TABLE trip_telemetry
  ADD COLUMN IF NOT EXISTS status              VARCHAR(24),
  ADD COLUMN IF NOT EXISTS dispatch_phase      VARCHAR(32),
  ADD COLUMN IF NOT EXISTS progress_km         DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS total_distance_km   DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS remaining_dwell_sec DOUBLE PRECISION;
