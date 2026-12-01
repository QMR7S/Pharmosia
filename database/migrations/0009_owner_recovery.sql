-- Owner recovery: fresh OAuth timestamp and independent high-entropy recovery code.
-- Existing sessions deliberately have auth_at=0; ordinary access remains valid, recovery requires fresh login.
ALTER TABLE sessions ADD COLUMN auth_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE admin_mfa_enrollments ADD COLUMN recovery_hash TEXT;
CREATE TABLE owner_recovery_credentials (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 code_hash TEXT NOT NULL UNIQUE CHECK(length(code_hash)=43),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE owner_recovery_enrollments (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 session_hash TEXT NOT NULL UNIQUE REFERENCES sessions(token_hash) ON DELETE CASCADE,
 old_hash TEXT NOT NULL CHECK(length(old_hash)=43),
 new_hash TEXT NOT NULL CHECK(length(new_hash)=43 AND new_hash<>old_hash),
 ciphertext TEXT NOT NULL,
 iv TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE TABLE owner_recovery_events (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 enrollment_id TEXT NOT NULL UNIQUE,
 counter INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
DROP TRIGGER bootstrap_guard;
CREATE TRIGGER bootstrap_guard BEFORE INSERT ON owner_bootstrap_events BEGIN
 SELECT CASE WHEN NOT EXISTS (
   SELECT 1 FROM admin_mfa_enrollments e JOIN sessions s ON s.token_hash=e.session_hash
   JOIN users u ON u.id=s.user_id
   WHERE e.id=NEW.enrollment_id AND e.user_id=NEW.user_id AND s.user_id=NEW.user_id
   AND e.expires_at>unixepoch() AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
   AND s.auth_at BETWEEN unixepoch()-300 AND unixepoch()
   AND e.recovery_hash IS NOT NULL AND length(e.recovery_hash)=43
   AND u.status='active'
   AND EXISTS(SELECT 1 FROM identities i WHERE i.user_id=u.id AND i.provider='google' AND i.verified_at IS NOT NULL)
   AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code IN ('owner','admin','support','instructor'))
   AND NOT EXISTS(SELECT 1 FROM user_roles WHERE role_code='owner')
   AND NOT EXISTS(SELECT 1 FROM admin_totp_credentials WHERE user_id=u.id)
   AND NEW.counter BETWEEN unixepoch()/30-1 AND unixepoch()/30+1
 ) THEN RAISE(ABORT,'bootstrap_denied') END;
END;
DROP TRIGGER bootstrap_apply;
CREATE TRIGGER bootstrap_apply AFTER INSERT ON owner_bootstrap_events BEGIN
 INSERT INTO admin_totp_credentials(user_id,enrollment_id,ciphertext,iv,last_counter)
 SELECT user_id,id,ciphertext,iv,NEW.counter FROM admin_mfa_enrollments WHERE id=NEW.enrollment_id;
 INSERT INTO owner_recovery_credentials(user_id,code_hash) SELECT user_id,recovery_hash FROM admin_mfa_enrollments WHERE id=NEW.enrollment_id;
 INSERT INTO user_roles(user_id,role_code,granted_by) VALUES(NEW.user_id,'owner',NEW.user_id);
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id)
 VALUES(NEW.reference,NEW.user_id,'owner_bootstrap','user',NEW.user_id);
 -- Deliberate security boundary: revoke prior sessions only after explicit successful bootstrap.
 UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=NEW.user_id AND revoked_at IS NULL;
 DELETE FROM admin_mfa_enrollments WHERE user_id=NEW.user_id;
END;
DROP TRIGGER admin_stepup_apply;
CREATE TRIGGER admin_stepup_apply AFTER INSERT ON admin_stepup_commands BEGIN
 UPDATE admin_totp_credentials SET last_counter=NEW.counter WHERE user_id=NEW.user_id;
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at,auth_at)
 SELECT NEW.new_hash,NEW.user_id,unixepoch(),expires_at,auth_at FROM sessions WHERE token_hash=NEW.old_hash;
 UPDATE sessions SET revoked_at=unixepoch() WHERE token_hash=NEW.old_hash;
 UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE session_hash=NEW.old_hash AND revoked_at IS NULL;
 INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at)
 SELECT NEW.id,NEW.new_hash,unixepoch(),min(unixepoch()+600,expires_at) FROM sessions WHERE token_hash=NEW.new_hash;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id)
 VALUES(NEW.id,NEW.user_id,'admin_mfa_verified','user',NEW.user_id);
 DELETE FROM admin_stepup_commands WHERE id=NEW.id;
END;
CREATE TRIGGER owner_recovery_guard BEFORE INSERT ON owner_recovery_events BEGIN
 SELECT CASE WHEN NOT EXISTS (
 SELECT 1 FROM owner_recovery_enrollments e JOIN owner_recovery_credentials r ON r.user_id=e.user_id AND r.code_hash=e.old_hash
 JOIN sessions s ON s.token_hash=e.session_hash JOIN users u ON u.id=s.user_id
 JOIN admin_totp_credentials c ON c.user_id=u.id
 WHERE e.id=NEW.enrollment_id AND e.user_id=NEW.user_id AND s.user_id=NEW.user_id
 AND e.expires_at>unixepoch() AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
 AND s.auth_at BETWEEN unixepoch()-300 AND unixepoch() AND u.status='active'
 AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code='owner')
 AND EXISTS(SELECT 1 FROM identities WHERE user_id=u.id AND provider='google' AND verified_at IS NOT NULL)
 AND NEW.counter BETWEEN unixepoch()/30-1 AND unixepoch()/30+1
 ) THEN RAISE(ABORT,'owner_recovery_denied') END;
END;
CREATE TRIGGER owner_recovery_apply AFTER INSERT ON owner_recovery_events BEGIN
 UPDATE admin_totp_credentials SET enrollment_id=NEW.enrollment_id,
 ciphertext=(SELECT ciphertext FROM owner_recovery_enrollments WHERE id=NEW.enrollment_id),
 iv=(SELECT iv FROM owner_recovery_enrollments WHERE id=NEW.enrollment_id),
 last_counter=NEW.counter WHERE user_id=NEW.user_id;
 UPDATE owner_recovery_credentials SET code_hash=(SELECT new_hash FROM owner_recovery_enrollments WHERE id=NEW.enrollment_id),updated_at=CURRENT_TIMESTAMP WHERE user_id=NEW.user_id;
 UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=NEW.user_id AND revoked_at IS NULL;
 UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE revoked_at IS NULL AND session_hash IN (SELECT token_hash FROM sessions WHERE user_id=NEW.user_id);
 DELETE FROM owner_recovery_enrollments WHERE user_id=NEW.user_id;
 DELETE FROM admin_mfa_enrollments WHERE user_id=NEW.user_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.user_id,'owner_mfa_recovered','user',NEW.user_id);
END;
CREATE TRIGGER owner_recovery_no_update BEFORE UPDATE ON owner_recovery_events BEGIN SELECT RAISE(ABORT,'owner_recovery_immutable'); END;
CREATE TRIGGER owner_recovery_no_delete BEFORE DELETE ON owner_recovery_events BEGIN SELECT RAISE(ABORT,'owner_recovery_immutable'); END;
