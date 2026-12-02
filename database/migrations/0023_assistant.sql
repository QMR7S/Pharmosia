-- I6 — AI assistant on the server.
-- ai_providers: model connections the owner adds from Control (behind admin MFA). A provider's key is either the name of a
--   Worker secret (key_mode='secret', key_ref) or a key the owner pasted, stored only as AES-GCM ciphertext under the
--   AI_KEY_SECRET Worker secret (key_mode='stored'). Keys are never returned; key_hint keeps the last four characters.
-- ai_usage: messages per user per day (UTC), the daily limit is platform_settings.ai_daily_limit.
-- ai_events: one row per model call for the owner's health view. No prompt or reply text is ever stored.
CREATE TABLE IF NOT EXISTS ai_providers (
 id TEXT PRIMARY KEY NOT NULL,
 label TEXT NOT NULL CHECK(length(trim(label)) BETWEEN 2 AND 60),
 kind TEXT NOT NULL CHECK(kind IN ('openai','anthropic','gemini','workers_ai')),
 base_url TEXT CHECK(base_url IS NULL OR (length(base_url) BETWEEN 8 AND 300 AND base_url NOT GLOB '*[ <>"]*')),
 model TEXT NOT NULL CHECK(length(trim(model)) BETWEEN 1 AND 160),
 key_mode TEXT NOT NULL CHECK(key_mode IN ('secret','stored','none')),
 key_ref TEXT CHECK(key_ref IS NULL OR key_ref GLOB '[A-Z][A-Z0-9_]*'),
 key_cipher TEXT,
 key_iv TEXT,
 key_hint TEXT CHECK(key_hint IS NULL OR length(key_hint)<=8),
 vision INTEGER NOT NULL DEFAULT 0 CHECK(vision IN (0,1)),
 files INTEGER NOT NULL DEFAULT 0 CHECK(files IN (0,1)),
 priority INTEGER NOT NULL DEFAULT 10 CHECK(priority BETWEEN 1 AND 99),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 temperature REAL NOT NULL DEFAULT 0.3 CHECK(temperature BETWEEN 0 AND 1.5),
 max_tokens INTEGER NOT NULL DEFAULT 1500 CHECK(max_tokens BETWEEN 128 AND 8192),
 last_test_at INTEGER,
 last_test_ok INTEGER CHECK(last_test_ok IS NULL OR last_test_ok IN (0,1)),
 last_test_ms INTEGER,
 last_test_note TEXT CHECK(last_test_note IS NULL OR length(last_test_note)<=200),
 created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
 CHECK((key_mode='secret' AND key_ref IS NOT NULL AND key_cipher IS NULL)
    OR (key_mode='stored' AND key_ref IS NULL AND key_cipher IS NOT NULL AND key_iv IS NOT NULL)
    OR (key_mode='none' AND key_ref IS NULL AND key_cipher IS NULL)),
 CHECK(kind='workers_ai' OR base_url IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_ai_providers_order ON ai_providers(enabled,priority);
CREATE TABLE IF NOT EXISTS ai_usage (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 day TEXT NOT NULL CHECK(day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
 count INTEGER NOT NULL DEFAULT 0 CHECK(count BETWEEN 0 AND 10000),
 PRIMARY KEY(user_id,day)
);
CREATE TABLE IF NOT EXISTS ai_events (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
 provider_id TEXT,
 purpose TEXT NOT NULL CHECK(purpose IN ('chat','test')),
 ok INTEGER NOT NULL CHECK(ok IN (0,1)),
 ms INTEGER NOT NULL CHECK(ms>=0),
 chars_out INTEGER NOT NULL DEFAULT 0,
 attachments INTEGER NOT NULL DEFAULT 0,
 error TEXT CHECK(error IS NULL OR length(error)<=80),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_ai_events_time ON ai_events(created_at);
