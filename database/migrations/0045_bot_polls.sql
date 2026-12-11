-- 0045 — Telegram quiz polls sent by the bot from the question bank: which student and question a poll belongs to,
-- so the vote (poll_answer) is recorded in the student's own progress like any other answer. Rows are short-lived.
CREATE TABLE IF NOT EXISTS bot_polls (
 poll_id TEXT PRIMARY KEY NOT NULL CHECK(length(poll_id) BETWEEN 1 AND 64),
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 question_id TEXT NOT NULL CHECK(length(question_id) BETWEEN 1 AND 40),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
