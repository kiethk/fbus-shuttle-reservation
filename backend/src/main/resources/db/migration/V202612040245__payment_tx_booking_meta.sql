ALTER TABLE payment_transactions
  ADD COLUMN IF NOT EXISTS trip_id UUID REFERENCES trips(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS boarding_stop_order INTEGER,
  ADD COLUMN IF NOT EXISTS alighting_stop_order INTEGER;
