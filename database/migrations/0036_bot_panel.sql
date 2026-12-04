-- Phase 4, batch 4: Telegram bot panels (student, instructor, owner).
-- A short-lived per-chat step for the two bot actions that wait for the next message:
-- 'reply' (the instructor's answer to a student question) and 'file' (a PDF or picture for a lecture).
CREATE TABLE IF NOT EXISTS bot_state (
 chat_id TEXT PRIMARY KEY NOT NULL CHECK(length(chat_id) BETWEEN 1 AND 32),
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 kind TEXT NOT NULL CHECK(kind IN ('reply','file')),
 data TEXT NOT NULL CHECK(json_valid(data) AND length(data)<=512),
 expires_at INTEGER NOT NULL
);
