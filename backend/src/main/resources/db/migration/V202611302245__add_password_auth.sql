-- Add password_hash & email_verified for password login + OTP-on-register flow
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_hash  VARCHAR(255),
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;

-- Mark seeded ADMIN as verified with default password: Admin@123
UPDATE users
SET password_hash  = crypt('Admin@123', gen_salt('bf', 10)),
    email_verified = true
WHERE email = 'admin@fpt.edu.vn';
