-- Additive Control management: no account or role is provisioned.
CREATE TABLE management_decisions (
 id TEXT PRIMARY KEY NOT NULL,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 mfa_id TEXT NOT NULL,
 target_type TEXT NOT NULL CHECK(target_type IN ('user','academy','role')),
 target_id TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('suspend','reactivate','revoke_sessions','activate','archive','restore_draft','revoke_admin','revoke_support')),
 previous_status TEXT NOT NULL,
 next_status TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_management_decisions_created ON management_decisions(created_at,id);
CREATE TRIGGER management_guard BEFORE INSERT ON management_decisions BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash
 JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id
 WHERE m.id=NEW.mfa_id AND u.id=NEW.actor_id AND u.status='active'
 AND ur.role_code IN ('owner','admin') AND (NEW.target_type='academy' OR ur.role_code='owner')
 AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
 AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()
 ) THEN RAISE(ABORT,'management_actor_denied') END;
 SELECT CASE WHEN NEW.target_type='user' AND NOT (
 NEW.target_id<>NEW.actor_id
 AND EXISTS(SELECT 1 FROM users WHERE id=NEW.target_id AND status=NEW.previous_status)
 AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code IN ('owner','admin','support'))
 AND ((NEW.action='suspend' AND NEW.previous_status='active' AND NEW.next_status='suspended')
 OR (NEW.action='reactivate' AND NEW.previous_status='suspended' AND NEW.next_status='active')
 OR (NEW.action='revoke_sessions' AND NEW.previous_status='active' AND NEW.next_status='active'))
 ) THEN RAISE(ABORT,'management_transition_denied') END;
 SELECT CASE WHEN NEW.target_type='academy' AND NOT (
 EXISTS(SELECT 1 FROM academies a WHERE a.id=NEW.target_id AND a.status=NEW.previous_status AND a.owner_id<>NEW.actor_id
 AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=a.owner_id AND role_code IN ('owner','admin','support'))
 AND (NEW.action<>'activate' OR EXISTS(SELECT 1 FROM users u JOIN instructor_profiles ip ON ip.user_id=u.id JOIN user_roles ur ON ur.user_id=u.id WHERE u.id=a.owner_id AND u.status='active' AND ip.verification_status='approved' AND ur.role_code='instructor')))
 AND ((NEW.action='activate' AND NEW.previous_status='draft' AND NEW.next_status='active'
 AND NOT EXISTS(SELECT 1 FROM courses WHERE academy_id=NEW.target_id AND status='published'))
 OR (NEW.action='suspend' AND NEW.previous_status='active' AND NEW.next_status='suspended')
 OR (NEW.action='restore_draft' AND NEW.previous_status='suspended' AND NEW.next_status='draft')
 OR (NEW.action='archive' AND NEW.previous_status='draft' AND NEW.next_status='archived'))
 ) THEN RAISE(ABORT,'management_transition_denied') END;
 SELECT CASE WHEN NEW.target_type='role' AND NOT (
 NEW.target_id<>NEW.actor_id
 AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code='owner')
 AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code=NEW.previous_status)
 AND ((NEW.action='revoke_admin' AND NEW.previous_status='admin') OR (NEW.action='revoke_support' AND NEW.previous_status='support'))
 AND NEW.next_status='revoked'
 ) THEN RAISE(ABORT,'management_transition_denied') END;
END;
CREATE TRIGGER management_apply AFTER INSERT ON management_decisions BEGIN
 UPDATE users SET status=NEW.next_status,updated_at=CURRENT_TIMESTAMP
 WHERE NEW.target_type='user' AND NEW.action IN ('suspend','reactivate') AND id=NEW.target_id;
 UPDATE academies SET status=NEW.next_status WHERE NEW.target_type='academy' AND id=NEW.target_id;
 DELETE FROM user_roles WHERE NEW.target_type='role' AND user_id=NEW.target_id AND role_code=NEW.previous_status;
 UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=NEW.target_id AND revoked_at IS NULL
 AND (NEW.target_type='role' OR (NEW.target_type='user' AND NEW.action IN ('suspend','reactivate','revoke_sessions')));
 UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE revoked_at IS NULL
 AND session_hash IN (SELECT token_hash FROM sessions WHERE user_id=NEW.target_id)
 AND (NEW.target_type='role' OR NEW.target_type='user');
 DELETE FROM admin_mfa_enrollments WHERE user_id=NEW.target_id AND NEW.target_type IN ('role','user');
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id)
 VALUES(NEW.id,NEW.actor_id,'management_'||NEW.action,NEW.target_type,NEW.target_id);
END;
CREATE TRIGGER management_no_update BEFORE UPDATE ON management_decisions BEGIN SELECT RAISE(ABORT,'management_audit_immutable'); END;
CREATE TRIGGER management_no_delete BEFORE DELETE ON management_decisions BEGIN SELECT RAISE(ABORT,'management_audit_immutable'); END;
