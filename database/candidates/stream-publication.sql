-- SOURCE ONLY. Apply after stream-quarantine.sql and stream-integrity.sql, never automatically.
-- Promotion is a trusted service result, not a teacher-supplied attestation.
CREATE TABLE stream_promotions (
 id TEXT PRIMARY KEY NOT NULL,
 attempt_id TEXT NOT NULL UNIQUE REFERENCES stream_upload_attempts(id) ON DELETE RESTRICT,
 asset_id TEXT NOT NULL UNIQUE,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 etag TEXT NOT NULL CHECK(length(etag) BETWEEN 1 AND 128 AND etag NOT GLOB '*[^A-Za-z0-9_-]*'),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 scanner_version TEXT NOT NULL CHECK(length(trim(scanner_version)) BETWEEN 1 AND 128),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 CHECK(asset_id=attempt_id)
);
CREATE TRIGGER stream_promotion_guard BEFORE INSERT ON stream_promotions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='owner' WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()) THEN RAISE(ABORT,'stream_promotion_denied') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM stream_upload_attempts t JOIN stream_upload_results r ON r.attempt_id=t.id AND r.status='stored' JOIN lessons l ON l.id=t.lesson_id JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=a.owner_id JOIN instructor_profiles ip ON ip.user_id=u.id WHERE t.id=NEW.attempt_id AND t.sha256=NEW.sha256 AND t.owner_id=a.owner_id AND a.owner_id<>NEW.actor_id AND l.kind='video' AND c.status IN ('draft','review') AND a.status IN ('draft','active') AND u.status='active' AND ip.verification_status='approved' AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code='instructor') AND EXISTS(SELECT 1 FROM instructor_licenses lic WHERE lic.user_id=u.id AND lic.revoked_at IS NULL AND lic.starts_at<=unixepoch() AND (lic.ends_at IS NULL OR lic.ends_at>unixepoch())) AND NOT EXISTS(SELECT 1 FROM assets v WHERE v.lesson_id=l.id AND v.status='ready')) THEN RAISE(ABORT,'stream_promotion_denied') END;
END;
CREATE TRIGGER stream_promotion_apply AFTER INSERT ON stream_promotions BEGIN
 INSERT INTO assets(id,lesson_id,object_key,media_type,bytes,status) SELECT NEW.asset_id,t.lesson_id,'video/'||t.id||'.mp4','video/mp4',t.bytes,'ready' FROM stream_upload_attempts t WHERE t.id=NEW.attempt_id;
 INSERT INTO stream_asset_verifications(asset_id,object_key,bytes,sha256,etag,scanner_version,codec_profile) SELECT NEW.asset_id,'video/'||t.id||'.mp4',t.bytes,NEW.sha256,NEW.etag,NEW.scanner_version,'h264-aac' FROM stream_upload_attempts t WHERE t.id=NEW.attempt_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'stream_promoted','asset',NEW.asset_id);
END;
CREATE TABLE stream_course_publications (
 id TEXT PRIMARY KEY NOT NULL,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 submission_id TEXT NOT NULL UNIQUE REFERENCES course_review_submissions(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 rights_confirmed INTEGER NOT NULL CHECK(rights_confirmed=1),
 delivery_confirmed INTEGER NOT NULL CHECK(delivery_confirmed=1),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER stream_publication_guard BEFORE INSERT ON stream_course_publications BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='owner' WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()) THEN RAISE(ABORT,'stream_publication_denied') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM courses c JOIN academies a ON a.id=c.academy_id JOIN users u ON u.id=a.owner_id JOIN instructor_profiles ip ON ip.user_id=u.id JOIN course_review_submissions cr ON cr.course_id=c.id AND cr.instructor_id=u.id WHERE c.id=NEW.course_id AND c.status='review' AND a.status IN ('draft','active') AND a.owner_id<>NEW.actor_id AND u.status='active' AND ip.verification_status='approved' AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code='instructor') AND EXISTS(SELECT 1 FROM instructor_licenses lic WHERE lic.user_id=u.id AND lic.revoked_at IS NULL AND lic.starts_at<=unixepoch() AND (lic.ends_at IS NULL OR lic.ends_at>unixepoch())) AND length(trim(c.description))>0 AND cr.id=NEW.submission_id AND cr.id=(SELECT latest.id FROM course_review_submissions latest WHERE latest.course_id=c.id ORDER BY latest.created_at DESC,latest.rowid DESC LIMIT 1) AND EXISTS(SELECT 1 FROM lessons l WHERE l.course_id=c.id) AND NOT EXISTS(SELECT 1 FROM lessons l WHERE l.course_id=c.id AND (l.kind<>'video' OR (SELECT count(*) FROM assets v JOIN stream_asset_verifications sv ON sv.asset_id=v.id JOIN stream_release_approvals ra ON ra.asset_id=v.id WHERE v.lesson_id=l.id AND v.status='ready' AND v.media_type='video/mp4' AND sv.object_key=v.object_key AND sv.bytes=v.bytes AND ra.submission_id=NEW.submission_id AND NOT EXISTS(SELECT 1 FROM stream_release_revocations rr WHERE rr.approval_id=ra.id))<>1))) THEN RAISE(ABORT,'stream_publication_denied') END;
END;
CREATE TRIGGER stream_publication_apply AFTER INSERT ON stream_course_publications BEGIN
 UPDATE academies SET status='active' WHERE id=(SELECT academy_id FROM courses WHERE id=NEW.course_id) AND status='draft';
 UPDATE courses SET status='published',reviewed_by=NEW.actor_id,reviewed_at=CURRENT_TIMESTAMP WHERE id=NEW.course_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'stream_course_published','course',NEW.course_id);
END;
CREATE TRIGGER stream_promotions_no_update BEFORE UPDATE ON stream_promotions BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_promotions_no_delete BEFORE DELETE ON stream_promotions BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_course_publications_no_update BEFORE UPDATE ON stream_course_publications BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
CREATE TRIGGER stream_course_publications_no_delete BEFORE DELETE ON stream_course_publications BEGIN SELECT RAISE(ABORT,'stream_audit_immutable'); END;
