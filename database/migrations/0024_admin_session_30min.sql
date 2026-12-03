-- 0024 — the owner/admin verified (MFA) session lasts 30 minutes instead of 10 (owner's request, 2026-12-03).
-- The 10-minute cap lived in a CHECK on admin_mfa_sessions (0005) and in the step-up trigger (0006 → 0009).
-- SQLite cannot change a CHECK in place, so the table is rebuilt with identical columns and rows; nothing else
-- references it by foreign key and no trigger is attached to it. legacy_alter_table keeps the RENAME from
-- re-validating other triggers that mention the table by name. Older Worker code (≤600 s) stays valid.
PRAGMA defer_foreign_keys = on;
PRAGMA legacy_alter_table = on;
CREATE TABLE admin_mfa_sessions_0024 (
 id TEXT PRIMARY KEY NOT NULL,
 session_hash TEXT NOT NULL UNIQUE REFERENCES sessions(token_hash) ON DELETE CASCADE,
 verified_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at>verified_at AND expires_at<=verified_at+1800),
 revoked_at INTEGER
);
INSERT INTO admin_mfa_sessions_0024(id,session_hash,verified_at,expires_at,revoked_at)
 SELECT id,session_hash,verified_at,expires_at,revoked_at FROM admin_mfa_sessions;
DROP TABLE admin_mfa_sessions;
ALTER TABLE admin_mfa_sessions_0024 RENAME TO admin_mfa_sessions;
DROP TRIGGER admin_stepup_apply;
CREATE TRIGGER admin_stepup_apply AFTER INSERT ON admin_stepup_commands BEGIN
 UPDATE admin_totp_credentials SET last_counter=NEW.counter WHERE user_id=NEW.user_id;
 INSERT INTO sessions(token_hash,user_id,created_at,expires_at,auth_at)
 SELECT NEW.new_hash,NEW.user_id,unixepoch(),expires_at,auth_at FROM sessions WHERE token_hash=NEW.old_hash;
 UPDATE sessions SET revoked_at=unixepoch() WHERE token_hash=NEW.old_hash;
 UPDATE admin_mfa_sessions SET revoked_at=unixepoch() WHERE session_hash=NEW.old_hash AND revoked_at IS NULL;
 INSERT INTO admin_mfa_sessions(id,session_hash,verified_at,expires_at)
 SELECT NEW.id,NEW.new_hash,unixepoch(),min(unixepoch()+1800,expires_at) FROM sessions WHERE token_hash=NEW.new_hash;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id)
 VALUES(NEW.id,NEW.user_id,'admin_mfa_verified','user',NEW.user_id);
 DELETE FROM admin_stepup_commands WHERE id=NEW.id;
END;
