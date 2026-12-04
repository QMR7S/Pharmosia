-- Phase 4, batch 3: what students see before subscribing, and what they say after.
-- * media_images: small JPEG/WebP pictures made on the device (avatar ≤ ~90 KB, covers ≤ ~260 KB), served by /api/img/<id>.
--   A new upload always gets a new id, so the picture can be cached for a long time. R2 can replace this later.
-- * instructor_showcase: the instructor's public page (photo, cover, headline, bio, contact accounts, public Telegram channel,
--   reply time, hours, own subscription terms).
-- * course_showcase: course cover, optional course Telegram channel, "what you'll learn" and requirements.
-- * course_reviews: one review per student per course, only with current access (checked in the same INSERT).
-- * course_comments: questions and comments, with replies (one level, Facebook style) and likes; replies may sit under a review.
-- Additive only. Moderation (hide) is recorded with who and when; authors delete their own words (soft delete).
CREATE TABLE IF NOT EXISTS media_images (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 8 AND 64 AND id NOT GLOB '*[^A-Za-z0-9_-]*'),
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 kind TEXT NOT NULL CHECK(kind IN ('avatar','cover','course')),
 data TEXT NOT NULL CHECK(length(data) BETWEEN 100 AND 360000 AND (data GLOB 'data:image/jpeg;base64,*' OR data GLOB 'data:image/webp;base64,*')),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_media_images_owner ON media_images(owner_id,created_at);

CREATE TABLE IF NOT EXISTS instructor_showcase (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES instructor_profiles(user_id) ON DELETE RESTRICT,
 headline TEXT CHECK(headline IS NULL OR length(headline) BETWEEN 1 AND 120),
 bio TEXT CHECK(bio IS NULL OR length(bio) BETWEEN 1 AND 2000),
 photo_id TEXT REFERENCES media_images(id) ON DELETE RESTRICT,
 cover_id TEXT REFERENCES media_images(id) ON DELETE RESTRICT,
 telegram TEXT CHECK(telegram IS NULL OR (length(telegram) BETWEEN 5 AND 32 AND telegram NOT GLOB '*[^A-Za-z0-9_]*')),
 telegram_channel TEXT CHECK(telegram_channel IS NULL OR (length(telegram_channel) BETWEEN 5 AND 64 AND telegram_channel NOT GLOB '*[^A-Za-z0-9_+-]*')),
 whatsapp TEXT CHECK(whatsapp IS NULL OR (length(whatsapp) BETWEEN 10 AND 13 AND whatsapp NOT GLOB '*[^0-9]*')),
 instagram TEXT CHECK(instagram IS NULL OR (length(instagram) BETWEEN 1 AND 30 AND instagram NOT GLOB '*[^A-Za-z0-9_.]*')),
 youtube TEXT CHECK(youtube IS NULL OR (length(youtube) BETWEEN 3 AND 60 AND youtube NOT GLOB '*[^A-Za-z0-9_.-]*')),
 reply_time TEXT CHECK(reply_time IS NULL OR reply_time IN ('hour','hours','day','days')),
 hours TEXT CHECK(hours IS NULL OR length(hours) BETWEEN 1 AND 60),
 terms TEXT CHECK(terms IS NULL OR length(terms) BETWEEN 1 AND 1500),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS course_showcase (
 course_id TEXT PRIMARY KEY NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 cover_id TEXT REFERENCES media_images(id) ON DELETE RESTRICT,
 telegram_channel TEXT CHECK(telegram_channel IS NULL OR (length(telegram_channel) BETWEEN 5 AND 64 AND telegram_channel NOT GLOB '*[^A-Za-z0-9_+-]*')),
 outcomes TEXT CHECK(outcomes IS NULL OR length(outcomes) BETWEEN 1 AND 1500),
 requirements TEXT CHECK(requirements IS NULL OR length(requirements) BETWEEN 1 AND 800),
 updated_by TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS course_reviews (
 id TEXT PRIMARY KEY NOT NULL,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 stars INTEGER NOT NULL CHECK(typeof(stars)='integer' AND stars BETWEEN 1 AND 5),
 body TEXT CHECK(body IS NULL OR length(body) BETWEEN 1 AND 1000),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
 hidden_at INTEGER,
 hidden_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 hidden_reason TEXT CHECK(hidden_reason IS NULL OR length(hidden_reason) BETWEEN 3 AND 300),
 UNIQUE(course_id,user_id),
 CHECK((hidden_at IS NULL)=(hidden_by IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_course_reviews_course ON course_reviews(course_id,hidden_at,updated_at DESC);
-- The instructor of the course can't review their own course.
CREATE TRIGGER IF NOT EXISTS course_reviews_not_owner BEFORE INSERT ON course_reviews
WHEN EXISTS(SELECT 1 FROM courses c JOIN academies a ON a.id=c.academy_id WHERE c.id=NEW.course_id AND a.owner_id=NEW.user_id)
BEGIN SELECT RAISE(ABORT,'review_denied'); END;

CREATE TABLE IF NOT EXISTS course_comments (
 id TEXT PRIMARY KEY NOT NULL,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 parent_id TEXT REFERENCES course_comments(id) ON DELETE RESTRICT,
 review_id TEXT REFERENCES course_reviews(id) ON DELETE RESTRICT,
 kind TEXT NOT NULL DEFAULT 'comment' CHECK(kind IN ('comment','question')),
 body TEXT NOT NULL CHECK(length(body) BETWEEN 1 AND 1000),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 edited_at INTEGER,
 deleted_at INTEGER,
 hidden_at INTEGER,
 hidden_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 hidden_reason TEXT CHECK(hidden_reason IS NULL OR length(hidden_reason) BETWEEN 3 AND 300),
 CHECK(parent_id IS NULL OR review_id IS NULL),
 CHECK((hidden_at IS NULL)=(hidden_by IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_course_comments_course ON course_comments(course_id,parent_id,created_at);
CREATE INDEX IF NOT EXISTS idx_course_comments_parent ON course_comments(parent_id,created_at);
CREATE INDEX IF NOT EXISTS idx_course_comments_review ON course_comments(review_id,created_at);
-- Replies stay one level deep and in the same course; a reply under a review belongs to that review's course.
CREATE TRIGGER IF NOT EXISTS course_comments_shape BEFORE INSERT ON course_comments
WHEN (NEW.parent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM course_comments p WHERE p.id=NEW.parent_id AND p.course_id=NEW.course_id AND p.parent_id IS NULL AND p.review_id IS NULL))
  OR (NEW.review_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM course_reviews r WHERE r.id=NEW.review_id AND r.course_id=NEW.course_id))
BEGIN SELECT RAISE(ABORT,'comment_denied'); END;

CREATE TABLE IF NOT EXISTS comment_likes (
 comment_id TEXT NOT NULL REFERENCES course_comments(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(comment_id,user_id)
);
CREATE TABLE IF NOT EXISTS review_likes (
 review_id TEXT NOT NULL REFERENCES course_reviews(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(review_id,user_id)
);
