-- F-BUS Shuttle Reservation — Initial Schema
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ========== ENUMS ==========
CREATE TYPE user_role          AS ENUM ('STUDENT', 'COORDINATOR', 'ADMIN');
CREATE TYPE location_kind      AS ENUM ('PICKUP_POINT', 'CAMPUS');
CREATE TYPE trip_status        AS ENUM ('OPEN', 'DEPARTED', 'CANCELLED');
CREATE TYPE reservation_status AS ENUM ('CONFIRMED', 'WAITLISTED', 'BOARDED', 'CANCELLED', 'NO_SHOW', 'EXPIRED');
CREATE TYPE entry_type         AS ENUM ('BOOKED', 'WALK_IN');
CREATE TYPE payment_status     AS ENUM ('PENDING', 'PAID', 'CANCELLED');
CREATE TYPE appeal_status      AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- ========== TABLES ==========

-- 1. users
CREATE TABLE users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id     VARCHAR(20) UNIQUE,
  email          VARCHAR(255) NOT NULL UNIQUE,
  full_name      VARCHAR(100) NOT NULL,
  role           user_role NOT NULL DEFAULT 'STUDENT',
  strike_count   INT NOT NULL DEFAULT 0,
  locked_until   TIMESTAMPTZ,
  is_active      BOOLEAN NOT NULL DEFAULT true,
  otp_hash       VARCHAR(128),
  otp_expires_at TIMESTAMPTZ,
  otp_attempts   INT NOT NULL DEFAULT 0,
  otp_sent_at    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. locations
CREATE TABLE locations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         VARCHAR(100) NOT NULL UNIQUE,
  kind         location_kind NOT NULL,
  address_note TEXT,
  maps_url     TEXT,
  is_active    BOOLEAN NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. monthly_passes
CREATE TABLE monthly_passes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id),
  valid_from  TIMESTAMPTZ NOT NULL,
  valid_until TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_passes_user_valid ON monthly_passes (user_id, valid_until DESC);

-- 4. payment_transactions
CREATE TABLE payment_transactions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id),
  order_code   BIGINT NOT NULL UNIQUE,
  amount       INT NOT NULL,
  status       payment_status NOT NULL DEFAULT 'PENDING',
  checkout_url TEXT,
  paid_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. trips
CREATE TABLE trips (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  origin_id             UUID NOT NULL REFERENCES locations(id),
  destination_id        UUID NOT NULL REFERENCES locations(id),
  departure_time        TIMESTAMPTZ NOT NULL,
  capacity              INT NOT NULL CHECK (capacity > 0),
  status                trip_status NOT NULL DEFAULT 'OPEN',
  boarding_opened_at    TIMESTAMPTZ,
  waitlist_seq_counter  INT NOT NULL DEFAULT 0,
  cancel_reason         TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_different_locations CHECK (origin_id <> destination_id)
);

-- 6. reservations
CREATE TABLE reservations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id      UUID NOT NULL REFERENCES trips(id),
  user_id      UUID NOT NULL REFERENCES users(id),
  ticket_code  VARCHAR(20) NOT NULL UNIQUE,
  status       reservation_status NOT NULL,
  entry_type   entry_type NOT NULL DEFAULT 'BOOKED',
  waitlist_seq INT,
  boarded_at   TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  no_show_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_active_reservation_per_trip
  ON reservations (trip_id, user_id)
  WHERE status IN ('CONFIRMED', 'WAITLISTED', 'BOARDED');

-- 7. notifications
CREATE TABLE notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id),
  trip_id    UUID REFERENCES trips(id),
  type       VARCHAR(30) NOT NULL,
  title      VARCHAR(200) NOT NULL,
  message    TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT false,
  email_sent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. audit_logs
CREATE TABLE audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    UUID NOT NULL REFERENCES users(id),
  entity_type VARCHAR(50) NOT NULL,
  entity_id   UUID NOT NULL,
  action      VARCHAR(50) NOT NULL,
  reason      TEXT,
  old_data    JSONB,
  new_data    JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. strike_appeals
CREATE TABLE strike_appeals (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id),
  reason      TEXT NOT NULL,
  status      appeal_status NOT NULL DEFAULT 'PENDING',
  admin_note  TEXT,
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. system_configs
CREATE TABLE system_configs (
  key   VARCHAR(50) PRIMARY KEY,
  value VARCHAR(100) NOT NULL
);

INSERT INTO system_configs (key, value) VALUES
  ('pass_price',          '50000'),
  ('pass_duration_days',  '30'),
  ('cutoff_warn_mins',    '60'),
  ('cutoff_cancel_mins',  '30'),
  ('boarding_open_mins',  '15'),
  ('max_strikes',         '3'),
  ('lock_duration_days',  '7'),
  ('max_cancel_per_trip', '2'),
  ('overlap_window_mins', '60');
