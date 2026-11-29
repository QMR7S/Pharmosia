-- Control V0.6 candidate. No role grants, bootstrap or MFA issuance in this migration.
-- Apply only after isolated tests, backup and migration baseline reconciliation.
CREATE TABLE admin_mfa_sessions (
 id TEXT PRIMARY KEY NOT NULL,
 session_hash TEXT NOT NULL UNIQUE REFERENCES sessions(token_hash) ON DELETE CASCADE,
 verified_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at>verified_at AND expires_at<=verified_at+600),
 revoked_at INTEGER
);
CREATE TABLE control_decisions (
 id TEXT PRIMARY KEY NOT NULL,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 -- Historical reference only; expired MFA/session records may be cleaned up.
 mfa_id TEXT NOT NULL,
 target_type TEXT NOT NULL CHECK(target_type IN ('instructor','course')),
 target_id TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('approve','reject','suspend','reactivate','return','archive')),
 previous_status TEXT NOT NULL,
 next_status TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_control_decisions_created ON control_decisions(created_at,id);
CREATE TRIGGER control_decision_guard BEFORE INSERT ON control_decisions BEGIN
 SELECT CASE WHEN NOT EXISTS (
   SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash
   JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id
   WHERE m.id=NEW.mfa_id AND u.id=NEW.actor_id AND u.status='active'
   AND ur.role_code IN ('owner','admin') AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
   AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()
 ) THEN RAISE(ABORT,'control_actor_denied') END;
 SELECT CASE WHEN NEW.target_type='instructor' AND (
   NEW.actor_id=NEW.target_id OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.target_id AND status='active')
   OR EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code IN ('owner','admin','support'))
 ) THEN RAISE(ABORT,'control_target_denied') END;
 SELECT CASE WHEN NEW.target_type='instructor' AND NOT (
   (NEW.action IN ('approve','reject') AND NEW.previous_status='pending'
     AND NEW.next_status=CASE NEW.action WHEN 'approve' THEN 'approved' ELSE 'rejected' END
     AND EXISTS(SELECT 1 FROM instructor_applications WHERE user_id=NEW.target_id AND status='pending')
     AND NOT EXISTS(SELECT 1 FROM instructor_profiles WHERE user_id=NEW.target_id AND verification_status IN ('approved','suspended'))
     AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code='instructor'))
   OR (NEW.action='suspend' AND NEW.previous_status='approved' AND NEW.next_status='suspended'
     AND EXISTS(SELECT 1 FROM instructor_profiles WHERE user_id=NEW.target_id AND verification_status='approved')
     AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code='instructor'))
   OR (NEW.action='reactivate' AND NEW.previous_status='suspended' AND NEW.next_status='approved'
     AND EXISTS(SELECT 1 FROM instructor_profiles WHERE user_id=NEW.target_id AND verification_status='suspended')
     AND EXISTS(SELECT 1 FROM instructor_applications WHERE user_id=NEW.target_id AND status='approved')
     AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code='instructor'))
 ) THEN RAISE(ABORT,'control_transition_denied') END;
 -- Publishing is deliberately impossible in V0.6. Course owners cannot moderate themselves.
 SELECT CASE WHEN NEW.target_type='course' AND NOT (
   EXISTS(SELECT 1 FROM courses c JOIN academies a ON a.id=c.academy_id
     WHERE c.id=NEW.target_id AND c.status=NEW.previous_status AND a.owner_id<>NEW.actor_id)
   AND ((NEW.previous_status='review' AND ((NEW.action='return' AND NEW.next_status='draft')
     OR (NEW.action='reject' AND NEW.next_status='rejected')))
     OR (NEW.previous_status='published' AND NEW.action='archive' AND NEW.next_status='archived'))
 ) THEN RAISE(ABORT,'control_transition_denied') END;
END;
CREATE TRIGGER control_decision_apply AFTER INSERT ON control_decisions BEGIN
 UPDATE instructor_applications SET status=NEW.next_status,reviewed_by=NEW.actor_id,reviewed_at=CURRENT_TIMESTAMP
 WHERE NEW.target_type='instructor' AND NEW.action IN ('approve','reject') AND user_id=NEW.target_id;
 INSERT INTO instructor_profiles(user_id,bio,institution,verification_status,reviewed_by,reviewed_at)
 SELECT user_id,bio,institution,'approved',NEW.actor_id,CURRENT_TIMESTAMP FROM instructor_applications
 WHERE NEW.target_type='instructor' AND NEW.action='approve' AND user_id=NEW.target_id
 ON CONFLICT(user_id) DO UPDATE SET bio=excluded.bio,institution=excluded.institution,
 verification_status='approved',reviewed_by=excluded.reviewed_by,reviewed_at=excluded.reviewed_at;
 UPDATE instructor_profiles SET verification_status=NEW.next_status,reviewed_by=NEW.actor_id,reviewed_at=CURRENT_TIMESTAMP
 WHERE NEW.target_type='instructor' AND NEW.action IN ('suspend','reactivate') AND user_id=NEW.target_id;
 INSERT INTO user_roles(user_id,role_code,granted_by)
 SELECT NEW.target_id,'instructor',NEW.actor_id WHERE NEW.target_type='instructor' AND NEW.action IN ('approve','reactivate');
 DELETE FROM user_roles WHERE NEW.target_type='instructor' AND NEW.action='suspend' AND user_id=NEW.target_id AND role_code='instructor';
 UPDATE courses SET status=NEW.next_status,reviewed_by=NEW.actor_id,reviewed_at=CURRENT_TIMESTAMP
 WHERE NEW.target_type='course' AND id=NEW.target_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id)
 VALUES(NEW.id,NEW.actor_id,'control_'||NEW.action,NEW.target_type,NEW.target_id);
END;
CREATE TRIGGER control_decision_no_update BEFORE UPDATE ON control_decisions BEGIN SELECT RAISE(ABORT,'control_audit_immutable'); END;
CREATE TRIGGER control_decision_no_delete BEFORE DELETE ON control_decisions BEGIN SELECT RAISE(ABORT,'control_audit_immutable'); END;
