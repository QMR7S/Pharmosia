-- Question bank stage 2: richer questions (per-option rationale, key point, topic, level, staged-case step data),
-- structured case presentations, figures, per-set locks opened by an unlimited subscription code (paid outside
-- the platform), and the price/payment note shown to students.
ALTER TABLE qb_questions ADD COLUMN rationale TEXT CHECK(rationale IS NULL OR (json_valid(rationale) AND json_type(rationale)='array' AND length(rationale)<=12000));
ALTER TABLE qb_questions ADD COLUMN pearl TEXT CHECK(pearl IS NULL OR length(pearl)<=2000);
ALTER TABLE qb_questions ADD COLUMN topic TEXT CHECK(topic IS NULL OR length(topic)<=160);
ALTER TABLE qb_questions ADD COLUMN level INTEGER CHECK(level IS NULL OR level BETWEEN 1 AND 3);
ALTER TABLE qb_questions ADD COLUMN extra TEXT CHECK(extra IS NULL OR (json_valid(extra) AND json_type(extra)='object' AND length(extra)<=12000));
ALTER TABLE qb_cases ADD COLUMN data TEXT CHECK(data IS NULL OR (json_valid(data) AND json_type(data)='object' AND length(data)<=30000));
ALTER TABLE qb_sets ADD COLUMN description TEXT CHECK(description IS NULL OR length(description)<=1000);
ALTER TABLE qb_settings ADD COLUMN price_text TEXT CHECK(price_text IS NULL OR length(price_text)<=120);
ALTER TABLE qb_settings ADD COLUMN pay_note TEXT CHECK(pay_note IS NULL OR length(pay_note)<=600);
CREATE TABLE IF NOT EXISTS qb_figures (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 1 AND 64 AND id NOT GLOB '*[^a-z0-9-]*'),
 svg TEXT NOT NULL CHECK(length(svg) BETWEEN 20 AND 200000),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
-- Subscription codes: one code = one student, unlimited time; issued by the owner (admin MFA), shown once.
CREATE TABLE IF NOT EXISTS qb_codes (
 id TEXT PRIMARY KEY NOT NULL,
 code_hash TEXT NOT NULL UNIQUE CHECK(length(code_hash) BETWEEN 32 AND 64),
 note TEXT CHECK(note IS NULL OR length(note)<=120),
 created_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 mfa_id TEXT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 redeemed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
 redeemed_at INTEGER,
 revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_qb_codes_created ON qb_codes(created_at);
CREATE TABLE IF NOT EXISTS qb_access (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 code_id TEXT REFERENCES qb_codes(id) ON DELETE SET NULL,
 granted_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS qb_redeem_fails (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_qb_redeem_fails ON qb_redeem_fails(user_id,created_at);
