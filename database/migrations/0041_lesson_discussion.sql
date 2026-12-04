-- Lesson discussion works like a social feed: every subscriber sees the lesson's questions and comments, replies
-- (instructor or classmates), replies to a reply (reply_to), and likes on posts and replies.
ALTER TABLE lesson_replies ADD COLUMN reply_to TEXT;
CREATE TABLE IF NOT EXISTS lesson_likes (
 target_kind TEXT NOT NULL CHECK(target_kind IN ('t','r')),
 target_id TEXT NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(target_kind,target_id,user_id)
);
CREATE INDEX IF NOT EXISTS idx_lesson_likes_user ON lesson_likes(user_id);
