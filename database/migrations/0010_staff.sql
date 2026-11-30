-- Staff invitation/activation. Never grants a role on migration.
CREATE TABLE staff_invites (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 mfa_id TEXT NOT NULL,
 role_code TEXT NOT NULL CHECK(role_code IN ('admin','support')),
 proof_hash TEXT NOT NULL UNIQUE CHECK(length(proof_hash)=43),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 expires_at INTEGER NOT NULL,
 consumed_at INTEGER,
 revoked_at INTEGER,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_staff_invites_user ON staff_invites(user_id,expires_at);
CREATE TABLE staff_enrollments (
 id TEXT PRIMARY KEY NOT NULL,
 invite_id TEXT NOT NULL REFERENCES staff_invites(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 session_hash TEXT NOT NULL UNIQUE REFERENCES sessions(token_hash) ON DELETE CASCADE,
 ciphertext TEXT NOT NULL,
 iv TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE TABLE staff_invite_cancellations (
 id TEXT PRIMARY KEY NOT NULL,
 invite_id TEXT NOT NULL UNIQUE REFERENCES staff_invites(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 mfa_id TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE staff_activation_events (
 id TEXT PRIMARY KEY NOT NULL,
 invite_id TEXT NOT NULL UNIQUE REFERENCES staff_invites(id) ON DELETE RESTRICT,
 enrollment_id TEXT NOT NULL UNIQUE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 counter INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER staff_invite_guard BEFORE INSERT ON staff_invites BEGIN
 SELECT CASE WHEN NEW.actor_id=NEW.user_id OR NEW.consumed_at IS NOT NULL OR NEW.revoked_at IS NOT NULL
 OR NEW.expires_at<=unixepoch() OR NEW.expires_at>unixepoch()+900
 OR NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id WHERE m.id=NEW.mfa_id AND u.id=NEW.actor_id AND u.status='active' AND ur.role_code='owner' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch())
 OR NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.user_id AND u.status='active' AND EXISTS(SELECT 1 FROM identities i WHERE i.user_id=u.id AND i.provider='google' AND i.verified_at IS NOT NULL) AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code='student') AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code<>'student') AND NOT EXISTS(SELECT 1 FROM admin_totp_credentials WHERE user_id=u.id))
 OR EXISTS(SELECT 1 FROM staff_invites WHERE user_id=NEW.user_id AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>unixepoch())
 THEN RAISE(ABORT,'staff_invite_denied') END;
END;
CREATE TRIGGER staff_invite_audit AFTER INSERT ON staff_invites BEGIN
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'staff_invite_'||NEW.role_code,'user',NEW.user_id);
END;
CREATE TRIGGER staff_cancel_guard BEFORE INSERT ON staff_invite_cancellations BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id WHERE m.id=NEW.mfa_id AND u.id=NEW.actor_id AND u.status='active' AND ur.role_code='owner' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch())
 OR NOT EXISTS(SELECT 1 FROM staff_invites WHERE id=NEW.invite_id AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>unixepoch())
 THEN RAISE(ABORT,'staff_cancel_denied') END;
END;
CREATE TRIGGER staff_cancel_apply AFTER INSERT ON staff_invite_cancellations BEGIN
 UPDATE staff_invites SET revoked_at=unixepoch() WHERE id=NEW.invite_id;
 DELETE FROM staff_enrollments WHERE invite_id=NEW.invite_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'staff_invite_cancel','staff_invite',NEW.invite_id);
END;
CREATE TRIGGER staff_activation_guard BEFORE INSERT ON staff_activation_events BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM staff_enrollments e JOIN staff_invites i ON i.id=e.invite_id AND i.user_id=e.user_id
 JOIN sessions s ON s.token_hash=e.session_hash JOIN users u ON u.id=s.user_id
 WHERE e.id=NEW.enrollment_id AND e.invite_id=NEW.invite_id AND e.user_id=NEW.user_id AND u.id=NEW.user_id
 AND e.expires_at>unixepoch() AND i.expires_at>unixepoch() AND i.consumed_at IS NULL AND i.revoked_at IS NULL
 AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND s.auth_at BETWEEN unixepoch()-300 AND unixepoch()
 AND u.status='active' AND EXISTS(SELECT 1 FROM identities WHERE user_id=u.id AND provider='google' AND verified_at IS NOT NULL)
 AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code='student')
 AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code<>'student')
 AND NOT EXISTS(SELECT 1 FROM admin_totp_credentials WHERE user_id=u.id)
 AND EXISTS(SELECT 1 FROM users o JOIN user_roles ur ON ur.user_id=o.id WHERE o.id=i.actor_id AND o.status='active' AND ur.role_code='owner')
 AND NEW.counter BETWEEN unixepoch()/30-1 AND unixepoch()/30+1
 ) THEN RAISE(ABORT,'staff_activation_denied') END;
END;
CREATE TRIGGER staff_activation_apply AFTER INSERT ON staff_activation_events BEGIN
 INSERT INTO admin_totp_credentials(user_id,enrollment_id,ciphertext,iv,last_counter)
 SELECT user_id,id,ciphertext,iv,NEW.counter FROM staff_enrollments WHERE id=NEW.enrollment_id;
 INSERT INTO user_roles(user_id,role_code,granted_by) SELECT user_id,role_code,actor_id FROM staff_invites WHERE id=NEW.invite_id;
 UPDATE staff_invites SET consumed_at=unixepoch() WHERE id=NEW.invite_id;
 UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=NEW.user_id AND revoked_at IS NULL;
 UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE revoked_at IS NULL AND session_hash IN (SELECT token_hash FROM sessions WHERE user_id=NEW.user_id);
 DELETE FROM staff_enrollments WHERE user_id=NEW.user_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.user_id,'staff_mfa_enrolled','staff_invite',NEW.invite_id);
END;
CREATE TRIGGER staff_event_no_update BEFORE UPDATE ON staff_activation_events BEGIN SELECT RAISE(ABORT,'staff_audit_immutable'); END;
CREATE TRIGGER staff_event_no_delete BEFORE DELETE ON staff_activation_events BEGIN SELECT RAISE(ABORT,'staff_audit_immutable'); END;
CREATE TRIGGER staff_cancel_no_update BEFORE UPDATE ON staff_invite_cancellations BEGIN SELECT RAISE(ABORT,'staff_audit_immutable'); END;
CREATE TRIGGER staff_cancel_no_delete BEFORE DELETE ON staff_invite_cancellations BEGIN SELECT RAISE(ABORT,'staff_audit_immutable'); END;
CREATE TRIGGER staff_role_revocation AFTER INSERT ON management_decisions WHEN NEW.target_type='role' BEGIN
 DELETE FROM admin_totp_credentials WHERE user_id=NEW.target_id AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code='owner');
 DELETE FROM staff_enrollments WHERE user_id=NEW.target_id;
 UPDATE staff_invites SET revoked_at=unixepoch() WHERE user_id=NEW.target_id AND consumed_at IS NULL AND revoked_at IS NULL;
END;
-- Also invalidate outstanding invitations on account suspension, so reactivation cannot reuse a stale invitation.
CREATE TRIGGER staff_user_suspension AFTER INSERT ON management_decisions WHEN NEW.target_type='user' AND NEW.action='suspend' BEGIN
 DELETE FROM staff_enrollments WHERE user_id=NEW.target_id;
 UPDATE staff_invites SET revoked_at=unixepoch() WHERE user_id=NEW.target_id AND consumed_at IS NULL AND revoked_at IS NULL;
END;
DROP TRIGGER admin_stepup_guard;
CREATE TRIGGER admin_stepup_guard BEFORE INSERT ON admin_stepup_commands BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id JOIN admin_totp_credentials c ON c.user_id=u.id
 WHERE s.token_hash=NEW.old_hash AND s.user_id=NEW.user_id AND u.status='active'
 AND s.revoked_at IS NULL AND s.expires_at>unixepoch()+5 AND NEW.new_hash<>NEW.old_hash
 AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code IN ('owner','admin','support'))
 AND NEW.counter>c.last_counter AND NEW.counter BETWEEN unixepoch()/30-1 AND unixepoch()/30+1
 ) THEN RAISE(ABORT,'stepup_denied') END;
END;
DROP TRIGGER support_resolution_guard;
CREATE TRIGGER support_resolution_guard BEFORE INSERT ON support_resolutions BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash
 JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id
 WHERE m.id=NEW.mfa_id AND u.id=NEW.actor_id AND u.status='active' AND ur.role_code IN ('owner','admin','support')
 AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
 AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()
 ) OR NOT EXISTS(SELECT 1 FROM support_tickets WHERE id=NEW.ticket_id AND status='open' AND user_id<>NEW.actor_id)
 THEN RAISE(ABORT,'support_resolution_denied') END;
END;
