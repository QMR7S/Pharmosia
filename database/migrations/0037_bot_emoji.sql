-- Custom (Telegram Premium) emoji for the bot, set by an owner simply by sending them to the bot:
-- each custom emoji in the message carries its ordinary emoji (alt) and its id; the bot then shows the custom one
-- wherever that ordinary emoji starts a button or appears in a message.
CREATE TABLE IF NOT EXISTS bot_emoji (
 alt TEXT PRIMARY KEY NOT NULL CHECK(length(alt) BETWEEN 1 AND 16),
 emoji_id TEXT NOT NULL CHECK(length(emoji_id) BETWEEN 5 AND 25 AND emoji_id NOT GLOB '*[^0-9]*'),
 set_by TEXT NOT NULL CHECK(length(set_by) BETWEEN 4 AND 20),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
