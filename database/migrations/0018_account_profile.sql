-- I1: account profile, synced preferences and notification read state. Additive only.
-- Field and university are the interface's stable ids (validated shape, not foreign keys): the
-- interface list of Iraqi universities is not a server table yet.
CREATE TABLE IF NOT EXISTS user_profiles (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
 field TEXT CHECK(field IS NULL OR (length(field) BETWEEN 1 AND 32 AND field NOT GLOB '*[^A-Za-z0-9_-]*')),
 university TEXT CHECK(university IS NULL OR (length(university) BETWEEN 1 AND 64 AND university NOT GLOB '*[^A-Za-z0-9_-]*')),
 study_year INTEGER CHECK(study_year IS NULL OR study_year BETWEEN 0 AND 7),
 college TEXT CHECK(college IS NULL OR length(college) BETWEEN 1 AND 80),
 phone TEXT CHECK(phone IS NULL OR (length(phone) BETWEEN 9 AND 12 AND phone NOT GLOB '*[^0-9]*')),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS user_preferences (
 user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE RESTRICT,
 prefs TEXT NOT NULL CHECK(json_valid(prefs) AND json_type(prefs)='object' AND length(prefs)<=2048),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS notification_reads (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 note_id TEXT NOT NULL CHECK(length(note_id) BETWEEN 1 AND 96 AND note_id NOT GLOB '*[^A-Za-z0-9:_.-]*'),
 read_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,note_id)
);
