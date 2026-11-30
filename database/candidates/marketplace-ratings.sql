-- Source-only verified-enrollment ratings pilot. No public publication or payment activation.
CREATE TABLE marketplace_ratings (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 stars INTEGER NOT NULL CHECK(typeof(stars)='integer' AND stars BETWEEN 1 AND 5),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 UNIQUE(user_id,course_id)
);
CREATE TRIGGER marketplace_rating_guard BEFORE INSERT ON marketplace_ratings BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM courses c JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id JOIN users u ON u.id=NEW.user_id JOIN sessions s ON s.user_id=u.id JOIN user_roles r ON r.user_id=u.id AND r.role_code='student' WHERE c.id=NEW.course_id AND c.status='published' AND a.status='active' AND a.owner_id<>u.id AND teacher.status='active' AND ip.verification_status='approved' AND EXISTS(SELECT 1 FROM user_roles tr WHERE tr.user_id=teacher.id AND tr.role_code='instructor') AND u.status='active' AND NOT EXISTS(SELECT 1 FROM user_roles elevated WHERE elevated.user_id=u.id AND elevated.role_code IN ('owner','admin','support')) AND s.token_hash=NEW.session_hash AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.course_id=c.id AND g.user_id=u.id AND g.revoked_at IS NULL AND g.starts_at<=unixepoch() AND (g.ends_at IS NULL OR g.ends_at>unixepoch()))) THEN RAISE(ABORT,'rating_denied') END;
END;
-- A reviewer may withdraw their own rating even after course access ends.
-- Retain an immutable audit record; do not silently erase the rating.
CREATE TABLE marketplace_rating_self_withdrawals (
 id TEXT PRIMARY KEY NOT NULL,
 rating_id TEXT NOT NULL UNIQUE REFERENCES marketplace_ratings(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER marketplace_rating_self_withdrawal_guard BEFORE INSERT ON marketplace_rating_self_withdrawals BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM marketplace_ratings rating JOIN users u ON u.id=rating.user_id JOIN sessions s ON s.user_id=u.id WHERE rating.id=NEW.rating_id AND u.id=NEW.user_id AND u.status='active' AND s.token_hash=NEW.session_hash AND s.revoked_at IS NULL AND s.expires_at>unixepoch()) THEN RAISE(ABORT,'rating_denied') END;
END;
CREATE TRIGGER marketplace_rating_self_withdrawal_no_update BEFORE UPDATE ON marketplace_rating_self_withdrawals BEGIN SELECT RAISE(ABORT,'rating_audit_immutable'); END;
CREATE TRIGGER marketplace_rating_self_withdrawal_no_delete BEFORE DELETE ON marketplace_rating_self_withdrawals BEGIN SELECT RAISE(ABORT,'rating_audit_immutable'); END;
CREATE TRIGGER marketplace_rating_self_withdrawal_audit AFTER INSERT ON marketplace_rating_self_withdrawals BEGIN INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.user_id,'marketplace_rating_self_withdrawn','rating',NEW.rating_id); END;
CREATE TABLE marketplace_rating_decisions (
 id TEXT PRIMARY KEY NOT NULL,
 rating_id TEXT NOT NULL UNIQUE REFERENCES marketplace_ratings(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 decision TEXT NOT NULL CHECK(decision IN ('approve','reject')),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER marketplace_rating_decision_guard BEFORE INSERT ON marketplace_rating_decisions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active' AND r.role_code='owner' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch() AND EXISTS(SELECT 1 FROM marketplace_ratings rating WHERE rating.id=NEW.rating_id AND rating.user_id<>u.id AND NOT EXISTS(SELECT 1 FROM marketplace_rating_self_withdrawals sw WHERE sw.rating_id=rating.id))) THEN RAISE(ABORT,'rating_denied') END;
END;
CREATE TABLE marketplace_rating_withdrawals (
 id TEXT PRIMARY KEY NOT NULL,
 rating_id TEXT NOT NULL UNIQUE REFERENCES marketplace_ratings(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER marketplace_rating_withdrawal_guard BEFORE INSERT ON marketplace_rating_withdrawals BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active' AND r.role_code='owner' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()) THEN RAISE(ABORT,'rating_denied') END;
END;
CREATE VIEW marketplace_rating_summary AS
 SELECT r.course_id,count(*) AS rating_count,round(avg(r.stars),2) AS average_stars
 FROM marketplace_ratings r JOIN marketplace_rating_decisions d ON d.rating_id=r.id AND d.decision='approve' JOIN courses c ON c.id=r.course_id JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id JOIN users reviewer ON reviewer.id=r.user_id
 WHERE c.status='published' AND a.status='active' AND teacher.status='active' AND ip.verification_status='approved' AND reviewer.status='active' AND EXISTS(SELECT 1 FROM user_roles tr WHERE tr.user_id=teacher.id AND tr.role_code='instructor') AND NOT EXISTS(SELECT 1 FROM marketplace_rating_withdrawals w WHERE w.rating_id=r.id) AND NOT EXISTS(SELECT 1 FROM marketplace_rating_self_withdrawals sw WHERE sw.rating_id=r.id)
 GROUP BY r.course_id;
CREATE TRIGGER marketplace_ratings_no_update BEFORE UPDATE ON marketplace_ratings BEGIN SELECT RAISE(ABORT,'rating_audit_immutable'); END;
CREATE TRIGGER marketplace_ratings_no_delete BEFORE DELETE ON marketplace_ratings BEGIN SELECT RAISE(ABORT,'rating_audit_immutable'); END;
CREATE TRIGGER marketplace_rating_decisions_no_update BEFORE UPDATE ON marketplace_rating_decisions BEGIN SELECT RAISE(ABORT,'rating_audit_immutable'); END;
CREATE TRIGGER marketplace_rating_decisions_no_delete BEFORE DELETE ON marketplace_rating_decisions BEGIN SELECT RAISE(ABORT,'rating_audit_immutable'); END;
CREATE TRIGGER marketplace_rating_withdrawals_no_update BEFORE UPDATE ON marketplace_rating_withdrawals BEGIN SELECT RAISE(ABORT,'rating_audit_immutable'); END;
CREATE TRIGGER marketplace_rating_withdrawals_no_delete BEFORE DELETE ON marketplace_rating_withdrawals BEGIN SELECT RAISE(ABORT,'rating_audit_immutable'); END;

CREATE TRIGGER marketplace_rating_audit AFTER INSERT ON marketplace_ratings BEGIN INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.user_id,'marketplace_rating_submitted','course',NEW.course_id); END;
CREATE TRIGGER marketplace_rating_decision_audit AFTER INSERT ON marketplace_rating_decisions BEGIN INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'marketplace_rating_'||NEW.decision,'rating',NEW.rating_id); END;
CREATE TRIGGER marketplace_rating_withdrawal_audit AFTER INSERT ON marketplace_rating_withdrawals BEGIN INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'marketplace_rating_withdrawn','rating',NEW.rating_id); END;
