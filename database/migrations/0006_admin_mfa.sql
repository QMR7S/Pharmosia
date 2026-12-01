-- V0.6 administrative MFA; no accounts or credentials are provisioned by migration.
CREATE TABLE admin_totp_credentials (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 enrollment_id TEXT NOT NULL UNIQUE,
 ciphertext TEXT NOT NULL,
 iv TEXT NOT NULL,
 last_counter INTEGER NOT NULL CHECK(last_counter>=0),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE admin_mfa_enrollments (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 session_hash TEXT NOT NULL UNIQUE REFERENCES sessions(token_hash) ON DELETE CASCADE,
 ciphertext TEXT NOT NULL,
 iv TEXT NOT NULL,
 expires_at INTEGER NOT NULL
);
CREATE TABLE admin_mfa_attempts (
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK(purpose IN ('bootstrap','stepup')),
 window INTEGER NOT NULL,
 attempts INTEGER NOT NULL CHECK(attempts BETWEEN 1 AND 5),
 PRIMARY KEY(user_id,purpose,window)
);
CREATE TABLE owner_bootstrap_events (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 reference TEXT NOT NULL UNIQUE,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 enrollment_id TEXT NOT NULL,
 counter INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER bootstrap_guard BEFORE INSERT ON owner_bootstrap_events BEGIN
 SELECT CASE WHEN NOT EXISTS (
   SELECT 1 FROM admin_mfa_enrollments e JOIN sessions s ON s.token_hash=e.session_hash
   JOIN users u ON u.id=s.user_id
   WHERE e.id=NEW.enrollment_id AND e.user_id=NEW.user_id AND s.user_id=NEW.user_id
   AND e.expires_at>unixepoch() AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
   AND s.created_at BETWEEN unixepoch()-300 AND unixepoch()
   AND u.status='active'
   AND EXISTS(SELECT 1 FROM identities i WHERE i.user_id=u.id AND i.provider='google' AND i.verified_at IS NOT NULL)
   AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code IN ('owner','admin','support','instructor'))
   AND NOT EXISTS(SELECT 1 FROM user_roles WHERE role_code='owner')
   AND NOT EXISTS(SELECT 1 FROM admin_totp_credentials WHERE user_id=u.id)
   AND NEW.counter BETWEEN unixepoch()/30-1 AND unixepoch()/30+1
 ) THEN RAISE(ABORT,'bootstrap_denied') END;
END;
CREATE TRIGGER bootstrap_apply AFTER INSERT ON owner_bootstrap_events BEGIN
 INSERT INTO admin_totp_credentials(user_id,enrollment_id,ciphertext,iv,last_counter)
 SELECT user_id,id,ciphertext,iv,NEW.counter FROM admin_mfa_enrollments WHERE id=NEW.enrollment_id;
 INSERT INTO user_roles(user_id,role_code,granted_by) VALUES(NEW.user_id,'owner',NEW.user_id);
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id)
 VALUES(NEW.reference,NEW.user_id,'owner_bootstrap','user',NEW.user_id);
 -- Deliberate security boundary: revoke prior sessions only after explicit successful bootstrap.
 UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=NEW.user_id AND revoked_at IS NULL;
 DELETE FROM admin_mfa_enrollments WHERE user_id=NEW.user_id;
END;
CREATE TRIGGER bootstrap_no_update BEFORE UPDATE ON owner_bootstrap_events BEGIN SELECT RAISE(ABORT,'bootstrap_immutable'); END;
CREATE TRIGGER bootstrap_no_delete BEFORE DELETE ON owner_bootstrap_events BEGIN SELECT RAISE(ABORT,'bootstrap_immutable'); END;
-- Transient atomic command; row is removed by AFTER INSERT trigger, never an audit record.
CREATE TABLE admin_stepup_commands (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL,
 old_hash TEXT NOT NULL,
 new_hash TEXT NOT NULL UNIQUE,
 counter INTEGER NOT NULL
);
CREATE TRIGGER admin_stepup_guard BEFORE INSERT ON admin_stepup_commands BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id JOIN admin_totp_credentials c ON c.user_id=u.id
 WHERE s.token_hash=NEW.old_hash AND s.user_id=NEW.user_id AND u.status='active'
 AND s.revoked_at IS NULL AND s.expires_at>unixepoch()+5 AND NEW.new_hash<>NEW.old_hash
 AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code IN ('owner','admin'))
 AND NEW.counter>c.last_counter AND NEW.counter BETWEEN unixepoch()/30-1 AND unixepoch()/30+1
 ) THEN RAISE(ABORT,'stepup_denied') END;
END;
CREATE TRIGGER admin_stepup_apply AFTER INSERT ON admin_stepup_commands BEGIN
 UPDATE admin_totp_credentials SET last_counter=NEW.counter WHERE user_id=NEW.user_id;
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at)
 SELECT NEW.new_hash,NEW.user_id,unixepoch(),expires_at FROM sessions WHERE token_hash=NEW.old_hash;
 UPDATE sessions SET revoked_at=unixepoch() WHERE token_hash=NEW.old_hash;
 UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE session_hash=NEW.old_hash AND revoked_at IS NULL;
 INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at)
 SELECT NEW.id,NEW.new_hash,unixepoch(),min(unixepoch()+600,expires_at) FROM sessions WHERE token_hash=NEW.new_hash;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id)
 VALUES(NEW.id,NEW.user_id,'admin_mfa_verified','user',NEW.user_id);
 DELETE FROM admin_stepup_commands WHERE id=NEW.id;
END;
