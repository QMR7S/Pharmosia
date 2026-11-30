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

-- Reconcile an existing immutable object without retry, overwrite or deletion.
CREATE TABLE stream_upload_reconciliations (
 id TEXT PRIMARY KEY NOT NULL,
 attempt_id TEXT NOT NULL UNIQUE REFERENCES stream_upload_attempts(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 etag TEXT NOT NULL CHECK(length(etag) BETWEEN 1 AND 128 AND etag NOT GLOB '*[^A-Za-z0-9_-]*'),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER stream_reconciliation_guard BEFORE INSERT ON stream_upload_reconciliations BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='owner' WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()) THEN RAISE(ABORT,'stream_reconciliation_denied') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stream_upload_attempts t JOIN lessons l ON l.id=t.lesson_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id LEFT JOIN stream_upload_results r ON r.attempt_id=t.id WHERE t.id=NEW.attempt_id AND t.sha256=NEW.sha256 AND t.owner_id=a.owner_id AND t.owner_id<>NEW.actor_id AND c.status IN ('draft','review') AND a.status IN ('draft','active') AND l.kind='video' AND (r.status='uncertain' OR (r.attempt_id IS NULL AND t.created_at<=unixepoch()-120))) THEN RAISE(ABORT,'stream_reconciliation_denied') END;
END;
CREATE TRIGGER stream_reconciliation_audit AFTER INSERT ON stream_upload_reconciliations BEGIN INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'stream_upload_reconciled','upload',NEW.attempt_id); END;
CREATE TRIGGER stream_reconciliation_no_update BEFORE UPDATE ON stream_upload_reconciliations BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_reconciliation_no_delete BEFORE DELETE ON stream_upload_reconciliations BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE VIEW stream_upload_ready AS
 SELECT t.id AS attempt_id,'stored' AS status,COALESCE(r.etag,x.etag) AS etag FROM stream_upload_attempts t LEFT JOIN stream_upload_results r ON r.attempt_id=t.id LEFT JOIN stream_upload_reconciliations x ON x.attempt_id=t.id
 WHERE (r.status='stored' OR x.id IS NOT NULL) AND (r.etag IS NULL OR x.etag IS NULL OR r.etag=x.etag);
