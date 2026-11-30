-- SOURCE ONLY. Never apply automatically. Small-file pilot, not final upload capacity.
CREATE TABLE stream_upload_attempts (
 id TEXT PRIMARY KEY NOT NULL,
 lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE RESTRICT,
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 object_key TEXT NOT NULL UNIQUE CHECK(object_key='quarantine/'||id||'.mp4'),
 bytes INTEGER NOT NULL CHECK(typeof(bytes)='integer' AND bytes BETWEEN 32 AND 8388608),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX stream_upload_owner_time ON stream_upload_attempts(owner_id,created_at);
CREATE TABLE stream_upload_results (
 attempt_id TEXT PRIMARY KEY NOT NULL REFERENCES stream_upload_attempts(id) ON DELETE RESTRICT,
 status TEXT NOT NULL CHECK(status IN ('stored','uncertain')),
 etag TEXT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 CHECK((status='stored' AND etag IS NOT NULL AND length(etag) BETWEEN 1 AND 128 AND etag NOT GLOB '*[^A-Za-z0-9_-]*') OR (status='uncertain' AND etag IS NULL))
);
CREATE TRIGGER stream_upload_attempt_guard BEFORE INSERT ON stream_upload_attempts BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=a.owner_id JOIN instructor_profiles ip ON ip.user_id=u.id JOIN user_roles r ON r.user_id=u.id AND r.role_code='instructor' JOIN sessions s ON s.user_id=u.id WHERE l.id=NEW.lesson_id AND l.kind='video' AND c.status='draft' AND a.status IN ('draft','active') AND u.id=NEW.owner_id AND u.status='active' AND ip.verification_status='approved' AND s.token_hash=NEW.session_hash AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND EXISTS(SELECT 1 FROM instructor_licenses lic WHERE lic.user_id=u.id AND lic.revoked_at IS NULL AND lic.starts_at<=unixepoch() AND (lic.ends_at IS NULL OR lic.ends_at>unixepoch()))) THEN RAISE(ABORT,'stream_upload_denied') END;
 SELECT CASE WHEN (SELECT count(*) FROM stream_upload_attempts WHERE owner_id=NEW.owner_id AND created_at>=unixepoch()-86400)>=10 OR (SELECT COALESCE(sum(bytes),0) FROM stream_upload_attempts WHERE owner_id=NEW.owner_id AND created_at>=unixepoch()-86400)+NEW.bytes>83886080 OR (SELECT count(*) FROM stream_upload_attempts WHERE created_at>=unixepoch()-86400)>=50 OR EXISTS(SELECT 1 FROM stream_upload_attempts WHERE lesson_id=NEW.lesson_id) THEN RAISE(ABORT,'stream_upload_denied') END;
END;
CREATE TRIGGER stream_upload_record AFTER INSERT ON stream_upload_attempts BEGIN
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.owner_id,'stream_upload_reserved','lesson',NEW.lesson_id);
END;
CREATE TRIGGER stream_upload_attempts_no_update BEFORE UPDATE ON stream_upload_attempts BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_upload_attempts_no_delete BEFORE DELETE ON stream_upload_attempts BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_upload_results_no_update BEFORE UPDATE ON stream_upload_results BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_upload_results_no_delete BEFORE DELETE ON stream_upload_results BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
