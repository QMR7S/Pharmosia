-- Source-only notification identity linking. No login, roles, or access grants.
CREATE TABLE connect_challenges(
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 challenge_hash TEXT NOT NULL UNIQUE,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 expires_at INTEGER NOT NULL CHECK(expires_at>created_at AND expires_at<=created_at+300)
);
CREATE INDEX connect_challenges_user_time ON connect_challenges(user_id,created_at);
CREATE TABLE connect_claims(
 challenge_id TEXT PRIMARY KEY NOT NULL REFERENCES connect_challenges(id) ON DELETE RESTRICT,
 telegram_user_id TEXT NOT NULL CHECK(length(telegram_user_id) BETWEEN 1 AND 16 AND telegram_user_id NOT GLOB '*[^0-9]*'),
 proof_hash TEXT NOT NULL UNIQUE,
 auth_date INTEGER NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE connect_links(
 id TEXT PRIMARY KEY NOT NULL,
 challenge_id TEXT NOT NULL UNIQUE REFERENCES connect_claims(challenge_id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT,
 telegram_user_id TEXT NOT NULL UNIQUE,
 session_hash TEXT NOT NULL,
 notifications_opt_in INTEGER NOT NULL CHECK(notifications_opt_in=1),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE connect_unlinks(
 id TEXT PRIMARY KEY NOT NULL,
 link_id TEXT NOT NULL UNIQUE REFERENCES connect_links(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER connect_challenge_guard BEFORE INSERT ON connect_challenges BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='student' WHERE s.token_hash=NEW.session_hash AND u.id=NEW.user_id AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND u.status='active' AND NOT EXISTS(SELECT 1 FROM user_roles x WHERE x.user_id=u.id AND x.role_code IN ('owner','admin','support')) AND NOT EXISTS(SELECT 1 FROM connect_links l WHERE l.user_id=u.id)) OR NEW.created_at<>unixepoch() OR (SELECT count(*) FROM connect_challenges WHERE user_id=NEW.user_id AND created_at>=unixepoch()-300)>=3 THEN RAISE(ABORT,'connect_denied') END;
END;
CREATE TRIGGER connect_claim_guard BEFORE INSERT ON connect_claims BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM connect_challenges c JOIN sessions s ON s.token_hash=c.session_hash JOIN users u ON u.id=c.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='student' WHERE c.id=NEW.challenge_id AND c.expires_at>unixepoch() AND s.user_id=u.id AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND u.status='active' AND NEW.auth_date BETWEEN c.created_at AND unixepoch() AND NOT EXISTS(SELECT 1 FROM user_roles x WHERE x.user_id=u.id AND x.role_code IN ('owner','admin','support')) AND NOT EXISTS(SELECT 1 FROM connect_links l WHERE l.user_id=u.id OR l.telegram_user_id=NEW.telegram_user_id)) THEN RAISE(ABORT,'connect_denied') END;
END;
CREATE TRIGGER connect_link_guard BEFORE INSERT ON connect_links BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM connect_challenges c JOIN connect_claims cl ON cl.challenge_id=c.id JOIN sessions s ON s.token_hash=c.session_hash JOIN users u ON u.id=c.user_id JOIN user_roles r ON r.user_id=u.id AND r.role_code='student' WHERE c.id=NEW.challenge_id AND c.expires_at>unixepoch() AND c.user_id=NEW.user_id AND c.session_hash=NEW.session_hash AND cl.telegram_user_id=NEW.telegram_user_id AND s.user_id=u.id AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND u.status='active' AND NOT EXISTS(SELECT 1 FROM user_roles x WHERE x.user_id=u.id AND x.role_code IN ('owner','admin','support'))) THEN RAISE(ABORT,'connect_denied') END;
END;
CREATE TRIGGER connect_unlink_guard BEFORE INSERT ON connect_unlinks BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM connect_links l JOIN sessions s ON s.user_id=l.user_id JOIN users u ON u.id=s.user_id WHERE l.id=NEW.link_id AND l.user_id=NEW.user_id AND s.token_hash=NEW.session_hash AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND u.status='active') THEN RAISE(ABORT,'connect_denied') END;
END;
CREATE TRIGGER connect_link_audit AFTER INSERT ON connect_links BEGIN INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.user_id,'connect_link_confirmed','user',NEW.user_id); END;
CREATE TRIGGER connect_unlink_audit AFTER INSERT ON connect_unlinks BEGIN INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.user_id,'connect_link_withdrawn','user',NEW.user_id); END;
CREATE TRIGGER connect_challenges_no_update BEFORE UPDATE ON connect_challenges BEGIN SELECT RAISE(ABORT,'connect_audit_immutable'); END;
CREATE TRIGGER connect_challenges_no_delete BEFORE DELETE ON connect_challenges BEGIN SELECT RAISE(ABORT,'connect_audit_immutable'); END;
CREATE TRIGGER connect_claims_no_update BEFORE UPDATE ON connect_claims BEGIN SELECT RAISE(ABORT,'connect_audit_immutable'); END;
CREATE TRIGGER connect_claims_no_delete BEFORE DELETE ON connect_claims BEGIN SELECT RAISE(ABORT,'connect_audit_immutable'); END;
CREATE TRIGGER connect_links_no_update BEFORE UPDATE ON connect_links BEGIN SELECT RAISE(ABORT,'connect_audit_immutable'); END;
CREATE TRIGGER connect_links_no_delete BEFORE DELETE ON connect_links BEGIN SELECT RAISE(ABORT,'connect_audit_immutable'); END;
CREATE TRIGGER connect_unlinks_no_update BEFORE UPDATE ON connect_unlinks BEGIN SELECT RAISE(ABORT,'connect_audit_immutable'); END;
CREATE TRIGGER connect_unlinks_no_delete BEFORE DELETE ON connect_unlinks BEGIN SELECT RAISE(ABORT,'connect_audit_immutable'); END;
