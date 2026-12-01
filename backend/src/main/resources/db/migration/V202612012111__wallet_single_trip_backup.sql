-- Support F-BUS Wallet (credit refund), Single-trip booking, Weekly pass, and Backup trips

-- 1. User internal wallet balance (VNĐ)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS wallet_balance INT NOT NULL DEFAULT 0;

-- 2. Payment transaction purpose & optional linked reservation
ALTER TABLE payment_transactions
  ADD COLUMN IF NOT EXISTS purpose VARCHAR(30) NOT NULL DEFAULT 'MONTHLY_PASS',
  ADD COLUMN IF NOT EXISTS reservation_id UUID REFERENCES reservations(id);

-- 3. Backup trip metadata
ALTER TABLE trips
  ADD COLUMN IF NOT EXISTS is_backup BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS parent_trip_id UUID REFERENCES trips(id);

-- 4. Single-trip booking metadata on reservations
ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS booking_type VARCHAR(20) NOT NULL DEFAULT 'PASS',
  ADD COLUMN IF NOT EXISTS paid_amount INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_expires_at TIMESTAMPTZ;

-- Recreate partial unique index to also guard PENDING_PAYMENT holds
DROP INDEX IF EXISTS uq_active_reservation_per_trip;
CREATE UNIQUE INDEX uq_active_reservation_per_trip
  ON reservations (trip_id, user_id)
  WHERE status IN ('PENDING_PAYMENT', 'CONFIRMED', 'WAITLISTED', 'BOARDED');

-- 5. New system configuration keys
INSERT INTO system_configs (key, value) VALUES
  ('single_trip_price',           '7000'),
  ('weekly_pass_price',           '15000'),
  ('weekly_pass_duration_days',   '7'),
  ('single_trip_window_hours',    '48'),
  ('pending_payment_mins',        '10'),
  ('backup_trigger_waitlist_count','10')
ON CONFLICT (key) DO NOTHING;
