PRAGMA foreign_keys = ON;

CREATE TABLE entries (
  id TEXT PRIMARY KEY NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('feature','release','announcement','guide','faq','legal','roadmap')),
  slug TEXT NOT NULL,
  generation INTEGER NOT NULL DEFAULT 0,
  draft_revision TEXT REFERENCES revisions(id),
  live_publication TEXT REFERENCES publications(id),
  scheduled_publication TEXT REFERENCES publications(id),
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0, 1)),
  updated_at TEXT NOT NULL,
  UNIQUE (type, slug)
);
CREATE TABLE revisions (
  id TEXT PRIMARY KEY NOT NULL,
  entry_id TEXT NOT NULL REFERENCES entries(id),
  body TEXT NOT NULL CHECK (json_valid(body)),
  author TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX revisions_entry ON revisions(entry_id, created_at DESC);
CREATE TABLE publications (
  id TEXT PRIMARY KEY NOT NULL,
  revision_id TEXT NOT NULL REFERENCES revisions(id),
  publish_at TEXT NOT NULL,
  expire_at TEXT,
  CHECK (expire_at IS NULL OR expire_at > publish_at)
);
CREATE TABLE media (
  id TEXT PRIMARY KEY NOT NULL,
  mime TEXT NOT NULL CHECK (mime = 'image/png'),
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  bytes BLOB NOT NULL CHECK (length(bytes) <= 524288),
  created_at TEXT NOT NULL
);
CREATE TABLE revision_media (
  revision_id TEXT NOT NULL REFERENCES revisions(id),
  media_id TEXT NOT NULL REFERENCES media(id),
  PRIMARY KEY (revision_id, media_id)
);
CREATE INDEX revision_media_by_media ON revision_media(media_id, revision_id);
CREATE TABLE journal (
  id TEXT PRIMARY KEY NOT NULL,
  entry_id TEXT REFERENCES entries(id),
  action TEXT NOT NULL,
  actor TEXT NOT NULL,
  at TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(details))
);
CREATE INDEX journal_recent ON journal(at DESC, id);
CREATE TABLE destinations (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  open_path TEXT NOT NULL,
  install_path TEXT NOT NULL,
  generation INTEGER NOT NULL DEFAULT 0
);
INSERT INTO destinations(id, open_path, install_path) VALUES (1, '/app/', '/install/');

CREATE TRIGGER revision_immutable_update BEFORE UPDATE ON revisions BEGIN SELECT RAISE(ABORT, 'immutable'); END;
CREATE TRIGGER revision_immutable_delete BEFORE DELETE ON revisions BEGIN SELECT RAISE(ABORT, 'immutable'); END;
CREATE TRIGGER publication_immutable_update BEFORE UPDATE ON publications BEGIN SELECT RAISE(ABORT, 'immutable'); END;
CREATE TRIGGER publication_immutable_delete BEFORE DELETE ON publications BEGIN SELECT RAISE(ABORT, 'immutable'); END;
CREATE TRIGGER journal_immutable_update BEFORE UPDATE ON journal BEGIN SELECT RAISE(ABORT, 'immutable'); END;
CREATE TRIGGER journal_immutable_delete BEFORE DELETE ON journal BEGIN SELECT RAISE(ABORT, 'immutable'); END;

CREATE TABLE legal_history (
  publication_id TEXT PRIMARY KEY NOT NULL REFERENCES publications(id),
  entry_id TEXT NOT NULL REFERENCES entries(id)
);
CREATE INDEX legal_history_entry ON legal_history(entry_id);
CREATE TRIGGER legal_history_immutable_update BEFORE UPDATE ON legal_history BEGIN SELECT RAISE(ABORT, 'immutable'); END;
CREATE TRIGGER legal_history_immutable_delete BEFORE DELETE ON legal_history BEGIN SELECT RAISE(ABORT, 'immutable'); END;
