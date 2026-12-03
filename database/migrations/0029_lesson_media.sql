-- Phase 2, batch 4 (2026-12-03): lecture video and files with no paid storage.
-- Video: an unlisted YouTube video; only its 11-character id is kept, and it is sent only to people who may open the lesson.
-- Files: PDF and images up to 20 MB each, kept in Workers KV (free, no card); the KV key is never sent to the browser,
-- and every download goes through the Worker, which checks the lesson's access first.
CREATE TABLE IF NOT EXISTS lesson_media (
 lesson_id TEXT PRIMARY KEY NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
 youtube_id TEXT CHECK(youtube_id IS NULL OR (length(youtube_id)=11 AND youtube_id NOT GLOB '*[^A-Za-z0-9_-]*')),
 updated_by TEXT NOT NULL REFERENCES users(id),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS lesson_files (
 id TEXT PRIMARY KEY NOT NULL,
 lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
 name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 120),
 mime TEXT NOT NULL CHECK(mime IN ('application/pdf','image/png','image/jpeg','image/webp')),
 size INTEGER NOT NULL CHECK(size BETWEEN 1 AND 20971520),
 kv_key TEXT NOT NULL UNIQUE,
 position INTEGER NOT NULL DEFAULT 0,
 created_by TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_lesson_files ON lesson_files(lesson_id, position);
