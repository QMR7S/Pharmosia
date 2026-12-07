-- 0044 — channels and groups where the official bot was added (comments on channel posts, inline mode needs nothing stored).
-- A channel owner adds the bot as an administrator; the bot then comments on each new post, at most a fixed number per day.
CREATE TABLE IF NOT EXISTS bot_channels (
 chat_id TEXT PRIMARY KEY NOT NULL CHECK(length(chat_id) BETWEEN 1 AND 32),
 kind TEXT NOT NULL CHECK(kind IN ('channel','supergroup','group')),
 title TEXT CHECK(title IS NULL OR length(title)<=256),
 username TEXT CHECK(username IS NULL OR length(username)<=64),
 linked_chat_id TEXT CHECK(linked_chat_id IS NULL OR length(linked_chat_id)<=32),
 linked_ok INTEGER NOT NULL DEFAULT 0 CHECK(linked_ok IN (0,1)),
 comments_enabled INTEGER NOT NULL DEFAULT 1 CHECK(comments_enabled IN (0,1)),
 day TEXT CHECK(day IS NULL OR day GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
 count_today INTEGER NOT NULL DEFAULT 0 CHECK(count_today>=0),
 total INTEGER NOT NULL DEFAULT 0 CHECK(total>=0),
 added_at INTEGER NOT NULL DEFAULT (unixepoch()),
 last_comment_at INTEGER
);
