-- SOURCE ONLY. Never apply automatically. Trusted scanner and authenticated approval API are not implemented yet.
-- An asset version may be released once, then irreversibly withdrawn. A replacement needs a new asset/key.
CREATE TABLE stream_asset_verifications (
 asset_id TEXT PRIMARY KEY NOT NULL REFERENCES assets(id) ON DELETE RESTRICT,
 object_key TEXT NOT NULL UNIQUE,
 bytes INTEGER NOT NULL CHECK(typeof(bytes)='integer' AND bytes BETWEEN 1 AND 536870912),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 etag TEXT NOT NULL CHECK(length(etag) BETWEEN 1 AND 128 AND etag NOT GLOB '*[^A-Za-z0-9_-]*'),
 scanner_version TEXT NOT NULL CHECK(length(trim(scanner_version)) BETWEEN 1 AND 128),
 codec_profile TEXT NOT NULL CHECK(codec_profile='h264-aac'),
 verified_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER stream_verification_guard BEFORE INSERT ON stream_asset_verifications BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM assets v JOIN lessons l ON l.id=v.lesson_id WHERE v.id=NEW.asset_id AND v.object_key=NEW.object_key AND v.bytes=NEW.bytes AND v.media_type='video/mp4' AND v.status='ready' AND l.kind='video') THEN RAISE(ABORT,'stream_verification_denied') END;
END;
CREATE TABLE stream_release_approvals (
 id TEXT PRIMARY KEY NOT NULL,
 asset_id TEXT NOT NULL UNIQUE REFERENCES stream_asset_verifications(asset_id) ON DELETE RESTRICT,
 submission_id TEXT NOT NULL REFERENCES course_review_submissions(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 rights_confirmed INTEGER NOT NULL CHECK(rights_confirmed=1),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER stream_release_guard BEFORE INSERT ON stream_release_approvals BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active' AND r.role_code='owner' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()) THEN RAISE(ABORT,'stream_release_denied') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stream_asset_verifications v JOIN assets av ON av.id=v.asset_id JOIN lessons l ON l.id=av.lesson_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN course_review_submissions cr ON cr.course_id=c.id AND cr.instructor_id=a.owner_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id WHERE v.asset_id=NEW.asset_id AND cr.id=NEW.submission_id AND cr.id=(SELECT latest.id FROM course_review_submissions latest WHERE latest.course_id=c.id ORDER BY latest.created_at DESC,latest.rowid DESC LIMIT 1) AND a.owner_id<>NEW.actor_id AND c.status IN ('review','published') AND a.status IN ('draft','active') AND ip.verification_status='approved' AND teacher.status='active' AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=teacher.id AND r.role_code='instructor') AND av.object_key=v.object_key AND av.bytes=v.bytes AND av.status='ready' AND av.media_type='video/mp4' AND l.kind='video') THEN RAISE(ABORT,'stream_release_denied') END;
END;
CREATE TABLE stream_release_revocations (
 id TEXT PRIMARY KEY NOT NULL,
 approval_id TEXT NOT NULL UNIQUE REFERENCES stream_release_approvals(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER stream_revoke_guard BEFORE INSERT ON stream_release_revocations BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active' AND r.role_code='owner' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()) THEN RAISE(ABORT,'stream_release_denied') END;
END;
CREATE TRIGGER stream_release_audit AFTER INSERT ON stream_release_approvals BEGIN INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'stream_release_approved','asset',NEW.asset_id); END;
CREATE TRIGGER stream_revoke_audit AFTER INSERT ON stream_release_revocations BEGIN INSERT INTO audit_events(id,actor_id,action,target_type,target_id) SELECT NEW.id,NEW.actor_id,'stream_release_revoked','asset',asset_id FROM stream_release_approvals WHERE id=NEW.approval_id; END;
CREATE TRIGGER stream_asset_verifications_no_update BEFORE UPDATE ON stream_asset_verifications BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_asset_verifications_no_delete BEFORE DELETE ON stream_asset_verifications BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_release_approvals_no_update BEFORE UPDATE ON stream_release_approvals BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_release_approvals_no_delete BEFORE DELETE ON stream_release_approvals BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_release_revocations_no_update BEFORE UPDATE ON stream_release_revocations BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_release_revocations_no_delete BEFORE DELETE ON stream_release_revocations BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
