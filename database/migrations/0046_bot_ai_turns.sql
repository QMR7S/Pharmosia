-- 0046 — the assistant's recent exchanges in Telegram, so that replying to an answer (private chat, inline message or a guest mention
-- in any chat) continues the conversation. Rows older than a week are purged as new ones arrive.
CREATE TABLE IF NOT EXISTS bot_ai_turns (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 chat_id TEXT NOT NULL CHECK(length(chat_id) BETWEEN 1 AND 32),
 message_id INTEGER,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 q TEXT NOT NULL CHECK(length(q)<=1300),
 a TEXT NOT NULL CHECK(length(a)<=6500),
 followups TEXT CHECK(followups IS NULL OR length(followups)<=800),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_bot_ai_turns_user ON bot_ai_turns(chat_id,user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bot_ai_turns_msg ON bot_ai_turns(chat_id,message_id);
