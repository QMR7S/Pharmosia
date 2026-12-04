-- Question bank (stage 1). Authored by the platform owner only, behind the admin MFA session.
-- Subjects belong to a field (pharmacy first) and a study stage and carry the CURRENT curriculum label.
-- A set records the curriculum it was written for; when the subject's curriculum changes, older sets are
-- derived as "previous curriculum" (still practisable, never deleted, kept out of timed ministerial-style exams).
CREATE TABLE IF NOT EXISTS qb_settings (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 access TEXT NOT NULL DEFAULT 'free' CHECK(access IN ('free','sample')),
 updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
INSERT OR IGNORE INTO qb_settings(singleton,access) VALUES (1,'free');
CREATE TABLE IF NOT EXISTS qb_subjects (
 id TEXT PRIMARY KEY NOT NULL,
 field TEXT NOT NULL CHECK(length(field) BETWEEN 1 AND 32 AND field NOT GLOB '*[^A-Za-z0-9_-]*'),
 stage INTEGER NOT NULL CHECK(stage BETWEEN 1 AND 6),
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 80),
 curriculum TEXT NOT NULL CHECK(length(trim(curriculum)) BETWEEN 1 AND 24),
 ministerial INTEGER NOT NULL DEFAULT 0 CHECK(ministerial IN (0,1)),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 position INTEGER NOT NULL DEFAULT 0,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_qb_subjects_field ON qb_subjects(field,stage,position);
CREATE TABLE IF NOT EXISTS qb_sets (
 id TEXT PRIMARY KEY NOT NULL,
 subject_id TEXT NOT NULL REFERENCES qb_subjects(id) ON DELETE RESTRICT,
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
 type TEXT NOT NULL CHECK(type IN ('general','ministerial','cases')),
 level INTEGER NOT NULL DEFAULT 2 CHECK(level BETWEEN 1 AND 3),
 curriculum TEXT NOT NULL CHECK(length(trim(curriculum)) BETWEEN 1 AND 24),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 free INTEGER NOT NULL DEFAULT 1 CHECK(free IN (0,1)),
 minutes INTEGER CHECK(minutes IS NULL OR minutes BETWEEN 1 AND 300),
 position INTEGER NOT NULL DEFAULT 0,
 created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
 published_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_qb_sets_subject ON qb_sets(subject_id,status,position);
CREATE TABLE IF NOT EXISTS qb_cases (
 id TEXT PRIMARY KEY NOT NULL,
 set_id TEXT NOT NULL REFERENCES qb_sets(id) ON DELETE CASCADE,
 title TEXT CHECK(title IS NULL OR length(title)<=120),
 body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 1 AND 4000),
 position INTEGER NOT NULL DEFAULT 0,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_qb_cases_set ON qb_cases(set_id,position);
CREATE TABLE IF NOT EXISTS qb_questions (
 id TEXT PRIMARY KEY NOT NULL,
 set_id TEXT NOT NULL REFERENCES qb_sets(id) ON DELETE CASCADE,
 case_id TEXT REFERENCES qb_cases(id) ON DELETE SET NULL,
 kind TEXT NOT NULL DEFAULT 'single' CHECK(kind IN ('single','multi','tf')),
 stem TEXT NOT NULL CHECK(length(trim(stem)) BETWEEN 1 AND 2000),
 options TEXT NOT NULL CHECK(json_valid(options) AND json_type(options)='array' AND json_array_length(options) BETWEEN 2 AND 6 AND length(options)<=6000),
 answer TEXT NOT NULL CHECK(json_valid(answer) AND json_type(answer)='array' AND json_array_length(answer) BETWEEN 1 AND 6),
 explanation TEXT CHECK(explanation IS NULL OR length(explanation)<=3000),
 reference TEXT CHECK(reference IS NULL OR length(reference)<=300),
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','removed')),
 position INTEGER NOT NULL DEFAULT 0,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_qb_questions_set ON qb_questions(set_id,status,position);
-- Per student and question: totals, spaced-repetition box (NULL = not in mistakes review) and the saved mark.
CREATE TABLE IF NOT EXISTS qb_progress (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 question_id TEXT NOT NULL REFERENCES qb_questions(id) ON DELETE CASCADE,
 tries INTEGER NOT NULL DEFAULT 0,
 correct INTEGER NOT NULL DEFAULT 0,
 last_ok INTEGER CHECK(last_ok IS NULL OR last_ok IN (0,1)),
 box INTEGER CHECK(box IS NULL OR box BETWEEN 0 AND 3),
 due_at INTEGER,
 marked INTEGER NOT NULL DEFAULT 0 CHECK(marked IN (0,1)),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(user_id,question_id)
);
CREATE INDEX IF NOT EXISTS idx_qb_progress_q ON qb_progress(question_id);
CREATE TABLE IF NOT EXISTS qb_attempts (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 set_id TEXT NOT NULL REFERENCES qb_sets(id) ON DELETE CASCADE,
 mode TEXT NOT NULL CHECK(mode IN ('practice','exam')),
 score INTEGER NOT NULL CHECK(score>=0),
 total INTEGER NOT NULL CHECK(total>=1 AND score<=total),
 seconds INTEGER CHECK(seconds IS NULL OR seconds BETWEEN 0 AND 86400),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_qb_attempts_user ON qb_attempts(user_id,set_id,created_at);
CREATE INDEX IF NOT EXISTS idx_qb_attempts_set ON qb_attempts(set_id,created_at);
CREATE TABLE IF NOT EXISTS qb_reports (
 id TEXT PRIMARY KEY NOT NULL,
 question_id TEXT NOT NULL REFERENCES qb_questions(id) ON DELETE CASCADE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 reason TEXT NOT NULL CHECK(reason IN ('wrong','unclear','typo','other')),
 note TEXT CHECK(note IS NULL OR length(note)<=500),
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','fixed','dismissed')),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 resolved_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_qb_reports_status ON qb_reports(status,created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_qb_reports_open ON qb_reports(question_id,user_id) WHERE status='open';
