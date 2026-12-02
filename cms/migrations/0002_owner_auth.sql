-- Additive owner authentication storage. Apply only to isolated preview CMS first.
CREATE TABLE IF NOT EXISTS owner_auth_sessions (
  token_hash TEXT PRIMARY KEY CHECK(length(token_hash)=64),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  verified_at INTEGER NOT NULL,
  revoked_at INTEGER,
  CHECK(expires_at > created_at)
);
CREATE INDEX IF NOT EXISTS owner_auth_sessions_expiry ON owner_auth_sessions(expires_at);
CREATE TABLE IF NOT EXISTS owner_auth_totp_state (
  owner_id TEXT PRIMARY KEY,
  last_accepted_step INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS owner_auth_recovery (
  code_hash TEXT PRIMARY KEY CHECK(length(code_hash)=64),
  used_at INTEGER
);
CREATE TABLE IF NOT EXISTS owner_auth_attempts (
  bucket_hash TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL CHECK(attempts >= 0)
);
