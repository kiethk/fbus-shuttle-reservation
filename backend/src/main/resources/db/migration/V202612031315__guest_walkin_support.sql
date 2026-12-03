-- Allow Walk-in reservations for unregistered students without creating user records
ALTER TABLE reservations
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS guest_student_id VARCHAR(20);
