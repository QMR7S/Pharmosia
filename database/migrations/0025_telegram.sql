-- Stage T1 (2026-12-03): Telegram account linking and one-time codes through the platform bot (@Pharmoapp).
-- The bot token lives only in the Worker secret TELEGRAM_BOT_TOKEN. Nothing here grants roles, sessions or access.
-- A link is created only when a signed-in user asks the app for a 10-minute one-use token and then opens the bot
-- with it (/start link_<token>); the server stores only the token's SHA-256.
CREATE TABLE IF NOT EXISTS telegram_links (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 telegram_user_id TEXT NOT NULL UNIQUE CHECK(length(telegram_user_id) BETWEEN 1 AND 16 AND telegram_user_id NOT GLOB '*[^0-9]*'),
 chat_id TEXT NOT NULL CHECK(length(chat_id) BETWEEN 1 AND 20),
 username TEXT CHECK(username IS NULL OR length(username) BETWEEN 1 AND 64),
 first_name TEXT CHECK(first_name IS NULL OR length(first_name) <= 128),
 linked_at INTEGER NOT NULL DEFAULT (unixepoch()),
 blocked_at INTEGER
);
CREATE TABLE IF NOT EXISTS telegram_link_tokens (
 token_hash TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 expires_at INTEGER NOT NULL CHECK(expires_at > created_at AND expires_at <= created_at + 600),
 used_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_tg_tokens_user ON telegram_link_tokens(user_id, created_at);
CREATE TABLE IF NOT EXISTS telegram_codes (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset','login','sensitive')),
 code_hash TEXT NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 expires_at INTEGER NOT NULL CHECK(expires_at > created_at AND expires_at <= created_at + 600),
 used_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_tg_codes_user ON telegram_codes(user_id, purpose, created_at);
-- Telegram may deliver an update more than once; each update_id is handled once.
CREATE TABLE IF NOT EXISTS telegram_updates (
 update_id INTEGER PRIMARY KEY NOT NULL,
 received_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_tg_updates_time ON telegram_updates(received_at);
