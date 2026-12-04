-- The bot's language for a Telegram user, chosen in the bot (🌐 button) or the Mini App. For a linked account the
-- account's own language (users.locale) is changed with it, so the app, the website, the Mini App and the bot agree.
CREATE TABLE IF NOT EXISTS bot_prefs (
 telegram_user_id TEXT PRIMARY KEY NOT NULL CHECK(length(telegram_user_id) BETWEEN 1 AND 20 AND telegram_user_id NOT GLOB '*[^0-9]*'),
 lang TEXT NOT NULL CHECK(lang IN ('ar','en')),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
-- Students who already got the "you've been away" reminder, so it is sent at most once per quiet spell.
CREATE TABLE IF NOT EXISTS nudges (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 kind TEXT NOT NULL CHECK(kind IN ('inactive','weekly')),
 sent_at INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(user_id,kind)
);
