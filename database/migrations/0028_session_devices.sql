-- Batch 1 (2026-12-03): real devices in "Security & devices". Each sign-in remembers a short device label
-- (browser · system — city) and when it was last used; people see and sign out their own devices.
ALTER TABLE sessions ADD COLUMN device TEXT CHECK(device IS NULL OR length(device) <= 80);
ALTER TABLE sessions ADD COLUMN last_seen INTEGER;
CREATE INDEX IF NOT EXISTS idx_sessions_user_live ON sessions(user_id, revoked_at, expires_at);
