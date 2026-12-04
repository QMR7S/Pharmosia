-- A lesson (topic) can carry several videos — parts in order, each with an optional title. lesson_media.youtube_id
-- stays the first part, so everything that plays "the lesson's video" keeps working unchanged.
CREATE TABLE IF NOT EXISTS lesson_videos (
 id TEXT PRIMARY KEY NOT NULL,
 lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
 youtube_id TEXT NOT NULL CHECK(length(youtube_id)=11 AND youtube_id NOT GLOB '*[^A-Za-z0-9_-]*'),
 title TEXT CHECK(title IS NULL OR length(title) BETWEEN 1 AND 120),
 position INTEGER NOT NULL CHECK(position BETWEEN 0 AND 19),
 created_by TEXT NOT NULL REFERENCES users(id),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 UNIQUE(lesson_id,position)
);
INSERT OR IGNORE INTO lesson_videos(id,lesson_id,youtube_id,title,position,created_by)
 SELECT lower(hex(randomblob(16))),m.lesson_id,m.youtube_id,NULL,0,m.updated_by FROM lesson_media m
 WHERE m.youtube_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM lesson_videos v WHERE v.lesson_id=m.lesson_id);
