-- Phase 4, batch 4: one-tap lesson playback in the phone's own browser engine.
-- YouTube asks "sign in to confirm you're not a bot" inside app web views (no YouTube sign-in there), but plays in Chrome,
-- where the person is already known to YouTube. The app (and the Telegram Mini App) open /learn/watch.html in a Chrome
-- tab inside the app with a short-lived ticket: the page has no Pharmosia cookie, so the ticket says who may watch which
-- lesson. Only the SHA-256 of the ticket is stored; it expires after 4 hours and is checked against current access.
CREATE TABLE IF NOT EXISTS watch_tickets (
 token_hash TEXT PRIMARY KEY NOT NULL CHECK(length(token_hash)=43),
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE RESTRICT,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 expires_at INTEGER NOT NULL,
 opened_at INTEGER,
 CHECK(expires_at>created_at)
);
CREATE INDEX IF NOT EXISTS idx_watch_tickets_user ON watch_tickets(user_id,created_at);
CREATE INDEX IF NOT EXISTS idx_watch_tickets_expiry ON watch_tickets(expires_at);
