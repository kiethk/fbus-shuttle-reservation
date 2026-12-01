-- Add PENDING_PAYMENT status for single-trip PayOS checkout holds
ALTER TYPE reservation_status ADD VALUE IF NOT EXISTS 'PENDING_PAYMENT' BEFORE 'CONFIRMED';
