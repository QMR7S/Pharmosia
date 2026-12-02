-- I4: owner platform controls — settings (with history), announcements, universities and suggestions.
-- Additive only. Every owner write goes through Control (session + admin MFA) and records the MFA id.
CREATE TABLE IF NOT EXISTS platform_settings (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 ai_daily_limit INTEGER NOT NULL DEFAULT 20 CHECK(ai_daily_limit BETWEEN 5 AND 200),
 student_signup INTEGER NOT NULL DEFAULT 1 CHECK(student_signup IN (0,1)),
 instructor_applications INTEGER NOT NULL DEFAULT 1 CHECK(instructor_applications IN (0,1)),
 notice_on INTEGER NOT NULL DEFAULT 0 CHECK(notice_on IN (0,1)),
 notice_text TEXT CHECK(notice_text IS NULL OR length(notice_text) BETWEEN 1 AND 200),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>=1),
 updated_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
 CHECK(notice_on=0 OR notice_text IS NOT NULL)
);
INSERT OR IGNORE INTO platform_settings(singleton) VALUES (1);
CREATE TABLE IF NOT EXISTS platform_setting_changes (
 id TEXT PRIMARY KEY NOT NULL,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 mfa_id TEXT NOT NULL,
 previous TEXT NOT NULL CHECK(json_valid(previous)),
 next TEXT NOT NULL CHECK(json_valid(next)),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS announcements (
 id TEXT PRIMARY KEY NOT NULL,
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 4 AND 80),
 body TEXT NOT NULL CHECK(length(trim(body)) BETWEEN 10 AND 400),
 audience TEXT NOT NULL CHECK(audience IN ('all','student','instructor')),
 field TEXT CHECK(field IS NULL OR (length(field) BETWEEN 1 AND 32 AND field NOT GLOB '*[^A-Za-z0-9_-]*')),
 priority TEXT NOT NULL DEFAULT 'info' CHECK(priority IN ('info','important')),
 created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 mfa_id TEXT NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 withdrawn_at INTEGER,
 withdrawn_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 CHECK((withdrawn_at IS NULL)=(withdrawn_by IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_announcements_live ON announcements(withdrawn_at,created_at DESC);
CREATE TABLE IF NOT EXISTS universities (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 2 AND 64 AND id NOT GLOB '*[^A-Za-z0-9_-]*'),
 name_ar TEXT NOT NULL CHECK(length(trim(name_ar)) BETWEEN 3 AND 120),
 name_en TEXT NOT NULL CHECK(length(trim(name_en)) BETWEEN 3 AND 120),
 governorate TEXT CHECK(governorate IS NULL OR length(governorate) BETWEEN 2 AND 60),
 kind TEXT NOT NULL CHECK(kind IN ('gov','priv')),
 created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS university_requests (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 3 AND 120),
 governorate TEXT CHECK(governorate IS NULL OR length(governorate) BETWEEN 2 AND 60),
 kind TEXT NOT NULL CHECK(kind IN ('gov','priv')),
 site TEXT CHECK(site IS NULL OR (length(site) BETWEEN 4 AND 200 AND site NOT GLOB '*[ <>"]*')),
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','added','declined')),
 note TEXT CHECK(note IS NULL OR length(note) BETWEEN 1 AND 200),
 university_id TEXT REFERENCES universities(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 decided_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 decided_at INTEGER,
 CHECK((status='added')=(university_id IS NOT NULL)),
 CHECK((status='open')=(decided_at IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_university_requests_open ON university_requests(user_id) WHERE status='open';
CREATE INDEX IF NOT EXISTS idx_university_requests_status ON university_requests(status,created_at);
