-- Pharmosia Core V0.2: schema only; no users or credentials are provisioned.
CREATE TABLE IF NOT EXISTS users (
 id TEXT PRIMARY KEY NOT NULL,
 display_name TEXT NOT NULL CHECK(length(trim(display_name)) BETWEEN 1 AND 120),
 locale TEXT NOT NULL DEFAULT 'ar' CHECK(locale IN ('ar','en')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','suspended','closed')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS identities (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 provider TEXT NOT NULL CHECK(provider IN ('email','google','telegram')),
 provider_subject TEXT NOT NULL,
 verified_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(provider,provider_subject)
);
CREATE INDEX IF NOT EXISTS idx_identities_user ON identities(user_id);
CREATE TABLE IF NOT EXISTS roles (
 code TEXT PRIMARY KEY NOT NULL CHECK(code IN ('student','instructor','admin','owner','support'))
);
INSERT OR IGNORE INTO roles(code) VALUES ('student'),('instructor'),('admin'),('owner'),('support');
CREATE TABLE IF NOT EXISTS user_roles (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 role_code TEXT NOT NULL REFERENCES roles(code) ON DELETE RESTRICT,
 granted_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 granted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(user_id,role_code)
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
 revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id,expires_at);
CREATE TABLE IF NOT EXISTS instructor_profiles (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 bio TEXT NOT NULL DEFAULT '',
 institution TEXT,
 verification_status TEXT NOT NULL DEFAULT 'pending' CHECK(verification_status IN ('pending','approved','rejected','suspended')),
 reviewed_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 reviewed_at TEXT,
 CHECK(verification_status!='approved' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS disciplines (
 id TEXT PRIMARY KEY NOT NULL,
 slug TEXT NOT NULL UNIQUE,
 name_ar TEXT NOT NULL,
 name_en TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS academies (
 id TEXT PRIMARY KEY NOT NULL,
 owner_id TEXT NOT NULL REFERENCES instructor_profiles(user_id) ON DELETE RESTRICT,
 slug TEXT NOT NULL UNIQUE,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 150),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','active','suspended','archived')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_academies_owner ON academies(owner_id);
CREATE TABLE IF NOT EXISTS courses (
 id TEXT PRIMARY KEY NOT NULL,
 academy_id TEXT NOT NULL REFERENCES academies(id) ON DELETE RESTRICT,
 discipline_id TEXT NOT NULL REFERENCES disciplines(id) ON DELETE RESTRICT,
 slug TEXT NOT NULL,
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 200),
 description TEXT NOT NULL DEFAULT '',
 price_iqd INTEGER NOT NULL DEFAULT 0 CHECK(typeof(price_iqd)='integer' AND price_iqd>=0),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','review','published','rejected','archived')),
 reviewed_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 reviewed_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(academy_id,slug),
 CHECK(status!='published' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_courses_catalog ON courses(status,discipline_id);
CREATE TABLE IF NOT EXISTS sections (
 id TEXT PRIMARY KEY NOT NULL,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 title TEXT NOT NULL,
 position INTEGER NOT NULL CHECK(position>=0),
 UNIQUE(course_id,position),
 UNIQUE(id,course_id)
);
CREATE TABLE IF NOT EXISTS lessons (
 id TEXT PRIMARY KEY NOT NULL,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 section_id TEXT NOT NULL,
 title TEXT NOT NULL,
 position INTEGER NOT NULL CHECK(position>=0),
 kind TEXT NOT NULL CHECK(kind IN ('video','file','text','quiz')),
 preview INTEGER NOT NULL DEFAULT 0 CHECK(preview IN (0,1)),
 FOREIGN KEY(section_id,course_id) REFERENCES sections(id,course_id) ON DELETE RESTRICT,
 UNIQUE(section_id,position),
 UNIQUE(id,course_id)
);
CREATE TABLE IF NOT EXISTS assets (
 id TEXT PRIMARY KEY NOT NULL,
 lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE RESTRICT,
 object_key TEXT NOT NULL UNIQUE,
 media_type TEXT NOT NULL,
 bytes INTEGER NOT NULL CHECK(bytes>=0),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ready','quarantined','deleted'))
);
CREATE INDEX IF NOT EXISTS idx_assets_lesson ON assets(lesson_id);
CREATE TABLE IF NOT EXISTS enrollment_grants (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 source TEXT NOT NULL CHECK(source IN ('manual','free','purchase')),
 source_ref TEXT NOT NULL,
 starts_at INTEGER NOT NULL,
 ends_at INTEGER CHECK(ends_at IS NULL OR ends_at>starts_at),
 revoked_at INTEGER,
 UNIQUE(user_id,course_id,source,source_ref)
);
CREATE INDEX IF NOT EXISTS idx_grants_lookup ON enrollment_grants(user_id,course_id,revoked_at,ends_at);
CREATE TABLE IF NOT EXISTS progress (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 lesson_id TEXT NOT NULL,
 position_seconds INTEGER NOT NULL DEFAULT 0 CHECK(position_seconds>=0),
 completed INTEGER NOT NULL DEFAULT 0 CHECK(completed IN (0,1)),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(lesson_id,course_id) REFERENCES lessons(id,course_id) ON DELETE RESTRICT,
 PRIMARY KEY(user_id,lesson_id)
);
CREATE TABLE IF NOT EXISTS audit_events (
 id TEXT PRIMARY KEY NOT NULL,
 actor_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
 action TEXT NOT NULL,
 target_type TEXT NOT NULL,
 target_id TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_audit_target ON audit_events(target_type,target_id,created_at);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_events(actor_id,created_at);
