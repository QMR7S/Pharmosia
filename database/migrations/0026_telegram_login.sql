-- Stage T2 (2026-12-03): passwordless sign-in and sign-up with Telegram (phone number shared from the bot).
-- A browser asks for an attempt and keeps a secret in an HttpOnly cookie; the person opens @Pharmoapp with the
-- attempt's link. An existing account must press "Yes, sign me in" in the bot; a new person shares their own
-- phone number (Telegram's contact button) and an account is created. Only the browser holding the cookie can
-- turn an approved attempt into a session, once. The server stores only hashes of the link token and the cookie.
CREATE TABLE IF NOT EXISTS telegram_logins (
 id TEXT PRIMARY KEY NOT NULL,
 token_hash TEXT NOT NULL UNIQUE,
 browser_hash TEXT NOT NULL UNIQUE,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','contact','approved','denied','consumed')),
 telegram_user_id TEXT CHECK(telegram_user_id IS NULL OR (length(telegram_user_id) BETWEEN 1 AND 16 AND telegram_user_id NOT GLOB '*[^0-9]*')),
 user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
 created_user INTEGER NOT NULL DEFAULT 0 CHECK(created_user IN (0,1)),
 device TEXT CHECK(device IS NULL OR length(device) <= 80),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 expires_at INTEGER NOT NULL CHECK(expires_at > created_at AND expires_at <= created_at + 600)
);
CREATE INDEX IF NOT EXISTS idx_tg_logins_tg ON telegram_logins(telegram_user_id, status, created_at);
