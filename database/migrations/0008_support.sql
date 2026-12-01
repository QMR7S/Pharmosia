-- Preview support inbox, no automatic support-role grants.
CREATE TABLE support_tickets (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 category TEXT NOT NULL CHECK(category IN ('account','course','technical','other')),
 subject TEXT NOT NULL CHECK(length(trim(subject)) BETWEEN 3 AND 150),
 message TEXT NOT NULL CHECK(length(trim(message)) BETWEEN 10 AND 2000),
 status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_support_user ON support_tickets(user_id,created_at,id);
CREATE INDEX idx_support_status ON support_tickets(status,created_at,id);
CREATE TABLE support_resolutions (
 id TEXT PRIMARY KEY NOT NULL,
 ticket_id TEXT NOT NULL UNIQUE REFERENCES support_tickets(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 mfa_id TEXT NOT NULL,
 reply TEXT NOT NULL CHECK(length(trim(reply)) BETWEEN 3 AND 2000),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER support_ticket_guard BEFORE INSERT ON support_tickets BEGIN
 SELECT CASE WHEN NEW.status<>'open' OR NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.user_id AND u.status='active')
 OR (SELECT count(*) FROM support_tickets WHERE user_id=NEW.user_id AND status='open')>=5
 OR (SELECT count(*) FROM support_tickets WHERE user_id=NEW.user_id AND created_at>=datetime('now','-1 day'))>=10
 THEN RAISE(ABORT,'support_ticket_denied') END;
END;
CREATE TRIGGER support_resolution_guard BEFORE INSERT ON support_resolutions BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash
 JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id
 WHERE m.id=NEW.mfa_id AND u.id=NEW.actor_id AND u.status='active' AND ur.role_code IN ('owner','admin')
 AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
 AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()
 ) OR NOT EXISTS(SELECT 1 FROM support_tickets WHERE id=NEW.ticket_id AND status='open')
 THEN RAISE(ABORT,'support_resolution_denied') END;
END;
CREATE TRIGGER support_resolution_apply AFTER INSERT ON support_resolutions BEGIN
 UPDATE support_tickets SET status='closed' WHERE id=NEW.ticket_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id)
 VALUES(NEW.id,NEW.actor_id,'support_resolve','support_ticket',NEW.ticket_id);
END;
CREATE TRIGGER support_resolution_no_update BEFORE UPDATE ON support_resolutions BEGIN SELECT RAISE(ABORT,'support_resolution_immutable'); END;
CREATE TRIGGER support_resolution_no_delete BEFORE DELETE ON support_resolutions BEGIN SELECT RAISE(ABORT,'support_resolution_immutable'); END;
