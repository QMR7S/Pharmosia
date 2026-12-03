-- Phase 3 (Android app): Google sign-in runs in the phone's browser and is handed back to the app with a one-time code.
-- oauth_attempts.app_challenge marks an attempt started by the app (SHA-256 of a verifier only the app holds);
-- app_handoffs keeps each code (hashed) for two minutes, single use, bound to that challenge.
ALTER TABLE oauth_attempts ADD COLUMN app_challenge TEXT;
CREATE TABLE IF NOT EXISTS app_handoffs (
 code_hash TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 challenge TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_app_handoffs_expiry ON app_handoffs(expires_at);
