-- V0.4: personal saved courses; no enrollment or payment is granted by saving.
CREATE TABLE IF NOT EXISTS favorites (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,course_id)
);
CREATE INDEX IF NOT EXISTS idx_favorites_course ON favorites(course_id);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(course_id,section_id,position);
