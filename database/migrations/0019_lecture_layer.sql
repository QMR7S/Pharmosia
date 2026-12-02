-- I2: lecture layer — questions/answers, Q&A threads, notes, watch map, chapters, lesson tools. Additive only.
-- Correct answers live only in lesson_questions; the API reveals them to a student only after that student answers.
CREATE TABLE IF NOT EXISTS lesson_questions (
 id TEXT PRIMARY KEY NOT NULL,
 lesson_id TEXT NOT NULL,
 course_id TEXT NOT NULL,
 position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 99),
 kind TEXT NOT NULL CHECK(kind IN ('mcq','multi','sa')),
 prompt TEXT NOT NULL CHECK(length(trim(prompt)) BETWEEN 3 AND 1000),
 options TEXT CHECK(options IS NULL OR (json_valid(options) AND json_type(options)='array' AND json_array_length(options) BETWEEN 2 AND 8 AND length(options)<=4000)),
 answer TEXT NOT NULL CHECK(json_valid(answer) AND length(answer)<=2000),
 explanation TEXT CHECK(explanation IS NULL OR length(explanation)<=2000),
 created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 removed_at INTEGER,
 FOREIGN KEY(lesson_id,course_id) REFERENCES lessons(id,course_id) ON DELETE RESTRICT,
 CHECK((kind='sa' AND options IS NULL AND json_type(answer)='text') OR (kind!='sa' AND options IS NOT NULL AND json_type(answer)='array'))
);
CREATE INDEX IF NOT EXISTS idx_lesson_questions ON lesson_questions(lesson_id,removed_at,position);
CREATE TABLE IF NOT EXISTS lesson_answers (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 question_id TEXT NOT NULL REFERENCES lesson_questions(id) ON DELETE RESTRICT,
 picks TEXT CHECK(picks IS NULL OR (json_valid(picks) AND json_type(picks)='array' AND length(picks)<=100)),
 text_answer TEXT CHECK(text_answer IS NULL OR length(text_answer) BETWEEN 1 AND 2000),
 correct INTEGER CHECK(correct IS NULL OR correct IN (0,1)),
 answered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,question_id),
 CHECK((picks IS NULL)!=(text_answer IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_lesson_answers_q ON lesson_answers(question_id);
CREATE TABLE IF NOT EXISTS lesson_threads (
 id TEXT PRIMARY KEY NOT NULL,
 lesson_id TEXT NOT NULL,
 course_id TEXT NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 kind TEXT NOT NULL CHECK(kind IN ('q','c')),
 body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 2 AND 1000),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 hidden_at INTEGER,
 hidden_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 FOREIGN KEY(lesson_id,course_id) REFERENCES lessons(id,course_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_lesson_threads ON lesson_threads(lesson_id,hidden_at,created_at);
CREATE TABLE IF NOT EXISTS lesson_replies (
 id TEXT PRIMARY KEY NOT NULL,
 thread_id TEXT NOT NULL REFERENCES lesson_threads(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 1000),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 hidden_at INTEGER,
 hidden_by TEXT REFERENCES users(id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_lesson_replies ON lesson_replies(thread_id,created_at);
CREATE TABLE IF NOT EXISTS lesson_notes (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 lesson_id TEXT NOT NULL,
 course_id TEXT NOT NULL,
 at_seconds INTEGER NOT NULL CHECK(at_seconds BETWEEN 0 AND 86400),
 body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 500),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(lesson_id,course_id) REFERENCES lessons(id,course_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_lesson_notes ON lesson_notes(user_id,lesson_id);
CREATE TABLE IF NOT EXISTS lesson_watch (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 lesson_id TEXT NOT NULL,
 course_id TEXT NOT NULL,
 position_seconds INTEGER NOT NULL CHECK(position_seconds BETWEEN 0 AND 86400),
 max_seconds INTEGER NOT NULL CHECK(max_seconds BETWEEN 0 AND 86400),
 duration_seconds INTEGER NOT NULL CHECK(duration_seconds BETWEEN 1 AND 86400),
 slices TEXT NOT NULL CHECK(length(slices)=20 AND slices NOT GLOB '*[^01]*'),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,lesson_id),
 FOREIGN KEY(lesson_id,course_id) REFERENCES lessons(id,course_id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS lesson_chapters (
 lesson_id TEXT NOT NULL,
 course_id TEXT NOT NULL,
 position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 29),
 at_seconds INTEGER NOT NULL CHECK(at_seconds BETWEEN 0 AND 86400),
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
 PRIMARY KEY(lesson_id,position),
 FOREIGN KEY(lesson_id,course_id) REFERENCES lessons(id,course_id) ON DELETE RESTRICT
);
CREATE TABLE IF NOT EXISTS course_tools (
 course_id TEXT PRIMARY KEY NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 tools TEXT NOT NULL CHECK(json_valid(tools) AND json_type(tools)='object' AND length(tools)<=400),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
