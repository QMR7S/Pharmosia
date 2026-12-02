-- I3: in-app notifications, subscription requests (student → instructor → code → one-tap activation)
-- and course reports. Additive only. No payment is taken here: instructors confirm payment off-platform.
CREATE TABLE IF NOT EXISTS user_notifications (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 actor_id TEXT REFERENCES users(id) ON DELETE RESTRICT,
 kind TEXT NOT NULL CHECK(kind IN ('nudge','request','report','system')),
 title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 120),
 body TEXT NOT NULL DEFAULT '' CHECK(length(body)<=500),
 link TEXT CHECK(link IS NULL OR (length(link) BETWEEN 2 AND 200 AND link GLOB '#[a-z]*' AND link NOT GLOB '*[^A-Za-z0-9#_:-]*')),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_user_notifications ON user_notifications(user_id,created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_notifications_actor ON user_notifications(actor_id,kind,created_at);
CREATE TABLE IF NOT EXISTS subscription_requests (
 id TEXT PRIMARY KEY NOT NULL,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 student_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 instructor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 message TEXT CHECK(message IS NULL OR length(message) BETWEEN 1 AND 500),
 status TEXT NOT NULL DEFAULT 'sent' CHECK(status IN ('sent','accepted','declined','cancelled','issued','activated')),
 note TEXT CHECK(note IS NULL OR length(note) BETWEEN 1 AND 500),
 code_id TEXT UNIQUE REFERENCES access_codes(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 decided_at INTEGER,
 activated_at INTEGER,
 CHECK(student_id!=instructor_id),
 CHECK((status IN ('issued','activated'))=(code_id IS NOT NULL)),
 CHECK((status='activated')=(activated_at IS NOT NULL))
);
-- at most one open request per student and course
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_requests_open ON subscription_requests(course_id,student_id) WHERE status IN ('sent','accepted','issued');
CREATE INDEX IF NOT EXISTS idx_subscription_requests_instructor ON subscription_requests(instructor_id,status,created_at);
CREATE INDEX IF NOT EXISTS idx_subscription_requests_student ON subscription_requests(student_id,created_at);
CREATE TABLE IF NOT EXISTS course_reports (
 id TEXT PRIMARY KEY NOT NULL,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 reason INTEGER NOT NULL CHECK(reason BETWEEN 0 AND 5),
 note TEXT CHECK(note IS NULL OR length(note) BETWEEN 1 AND 500),
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved')),
 reply TEXT CHECK(reply IS NULL OR length(reply) BETWEEN 1 AND 500),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 resolved_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 resolved_at INTEGER,
 CHECK((status='resolved')=(resolved_at IS NOT NULL AND resolved_by IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_course_reports_open ON course_reports(course_id,user_id) WHERE status='open';
CREATE INDEX IF NOT EXISTS idx_course_reports_status ON course_reports(status,created_at);
