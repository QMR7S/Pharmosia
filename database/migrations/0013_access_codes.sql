-- Code-based access, not payments. Separate approval and entitlement.
CREATE TABLE access_codes (
 id TEXT PRIMARY KEY NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('instructor','course')),
 issuer_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 course_id TEXT REFERENCES courses(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT,
 code_hash TEXT NOT NULL UNIQUE CHECK(length(code_hash)=43),
 duration_days INTEGER CHECK(duration_days IS NULL OR (typeof(duration_days)='integer' AND duration_days BETWEEN 1 AND 3650)),
 expires_at INTEGER NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 consumed_at INTEGER,
 revoked_at INTEGER,
 CHECK((kind='instructor' AND course_id IS NULL AND mfa_id IS NOT NULL) OR (kind='course' AND course_id IS NOT NULL AND mfa_id IS NULL))
);
CREATE INDEX idx_access_codes_issuer ON access_codes(issuer_id,created_at);
CREATE INDEX idx_access_codes_recipient ON access_codes(recipient_id,kind,expires_at);
CREATE TABLE instructor_licenses (
 id TEXT PRIMARY KEY NOT NULL REFERENCES access_codes(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 starts_at INTEGER NOT NULL,
 ends_at INTEGER CHECK(ends_at IS NULL OR ends_at>starts_at),
 revoked_at INTEGER
);
CREATE INDEX idx_instructor_license_active ON instructor_licenses(user_id,revoked_at,ends_at);
CREATE TABLE code_redemptions (
 id TEXT PRIMARY KEY NOT NULL,
 code_id TEXT NOT NULL UNIQUE REFERENCES access_codes(id) ON DELETE RESTRICT,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE code_cancellations (
 id TEXT PRIMARY KEY NOT NULL,
 code_id TEXT NOT NULL REFERENCES access_codes(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 mfa_id TEXT,
 session_hash TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER access_code_guard BEFORE INSERT ON access_codes BEGIN
 SELECT CASE WHEN NEW.issuer_id=NEW.recipient_id OR NEW.consumed_at IS NOT NULL OR NEW.revoked_at IS NOT NULL OR NEW.expires_at<=unixepoch() OR NEW.expires_at>unixepoch()+2592000
 OR NOT EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=NEW.session_hash AND u.id=NEW.issuer_id AND u.status='active' AND s.revoked_at IS NULL AND s.expires_at>unixepoch())
 OR NOT EXISTS(SELECT 1 FROM users u JOIN user_roles r ON r.user_id=u.id WHERE u.id=NEW.recipient_id AND u.status='active' AND r.role_code='student')
 OR EXISTS(SELECT 1 FROM access_codes WHERE recipient_id=NEW.recipient_id AND kind=NEW.kind AND course_id IS NEW.course_id AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>unixepoch())
 THEN RAISE(ABORT,'code_issue_denied') END;
 SELECT CASE WHEN NEW.kind='instructor' AND NOT(
 EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN user_roles r ON r.user_id=NEW.issuer_id WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND r.role_code='owner' AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch())
 AND EXISTS(SELECT 1 FROM instructor_profiles p JOIN user_roles r ON r.user_id=p.user_id WHERE p.user_id=NEW.recipient_id AND p.verification_status='approved' AND r.role_code='instructor')
 ) THEN RAISE(ABORT,'code_issue_denied') END;
 SELECT CASE WHEN NEW.kind='course' AND NOT(
 EXISTS(SELECT 1 FROM courses c JOIN academies a ON a.id=c.academy_id JOIN instructor_profiles p ON p.user_id=a.owner_id JOIN user_roles r ON r.user_id=a.owner_id WHERE c.id=NEW.course_id AND c.status='published' AND a.status='active' AND a.owner_id=NEW.issuer_id AND p.verification_status='approved' AND r.role_code='instructor')
 AND EXISTS(SELECT 1 FROM instructor_licenses l WHERE l.user_id=NEW.issuer_id AND l.revoked_at IS NULL AND l.starts_at<=unixepoch() AND (l.ends_at IS NULL OR l.ends_at>unixepoch()))
 AND (SELECT count(*) FROM access_codes WHERE issuer_id=NEW.issuer_id AND kind='course' AND created_at>=unixepoch()-86400)<200
 AND (SELECT count(*) FROM access_codes WHERE issuer_id=NEW.issuer_id AND kind='course' AND consumed_at IS NULL AND revoked_at IS NULL AND expires_at>unixepoch())<50
 ) THEN RAISE(ABORT,'code_issue_denied') END;
END;
CREATE TRIGGER access_code_issue_audit AFTER INSERT ON access_codes BEGIN
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.issuer_id,'access_code_issued','access_code',NEW.id);
END;
CREATE TRIGGER redemption_guard BEFORE INSERT ON code_redemptions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM access_codes c JOIN sessions s ON s.user_id=NEW.user_id JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id WHERE c.id=NEW.code_id AND c.recipient_id=NEW.user_id AND c.consumed_at IS NULL AND c.revoked_at IS NULL AND c.expires_at>unixepoch() AND u.status='active' AND r.role_code='student' AND s.token_hash=NEW.session_hash AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
 AND ((c.kind='instructor' AND EXISTS(SELECT 1 FROM instructor_profiles ip JOIN user_roles ir ON ir.user_id=ip.user_id WHERE ip.user_id=u.id AND ip.verification_status='approved' AND ir.role_code='instructor'))
 OR (c.kind='course' AND EXISTS(SELECT 1 FROM courses co JOIN academies a ON a.id=co.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id JOIN user_roles ir ON ir.user_id=teacher.id WHERE co.id=c.course_id AND co.status='published' AND a.status='active' AND a.owner_id=c.issuer_id AND teacher.status='active' AND ip.verification_status='approved' AND ir.role_code='instructor') AND EXISTS(SELECT 1 FROM instructor_licenses l WHERE l.user_id=c.issuer_id AND l.revoked_at IS NULL AND l.starts_at<=unixepoch() AND (l.ends_at IS NULL OR l.ends_at>unixepoch()))))
 ) THEN RAISE(ABORT,'code_redeem_denied') END;
 -- Renewal codes cannot shorten an existing grant. Reject overlap; issue renewal near/after expiry.
 SELECT CASE WHEN EXISTS(SELECT 1 FROM access_codes c WHERE c.id=NEW.code_id AND ((c.kind='instructor' AND EXISTS(SELECT 1 FROM instructor_licenses l WHERE l.user_id=NEW.user_id AND l.revoked_at IS NULL AND (l.ends_at IS NULL OR l.ends_at>unixepoch()))) OR (c.kind='course' AND EXISTS(SELECT 1 FROM enrollment_grants g WHERE g.user_id=NEW.user_id AND g.course_id=c.course_id AND g.revoked_at IS NULL AND (g.ends_at IS NULL OR g.ends_at>unixepoch()))))) THEN RAISE(ABORT,'code_redeem_denied') END;
END;
CREATE TRIGGER redemption_apply AFTER INSERT ON code_redemptions BEGIN
 INSERT INTO instructor_licenses(id,user_id,starts_at,ends_at) SELECT id,NEW.user_id,unixepoch(),CASE WHEN duration_days IS NULL THEN NULL ELSE unixepoch()+duration_days*86400 END FROM access_codes WHERE id=NEW.code_id AND kind='instructor';
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at,ends_at) SELECT id,NEW.user_id,course_id,'manual',id,unixepoch(),CASE WHEN duration_days IS NULL THEN NULL ELSE unixepoch()+duration_days*86400 END FROM access_codes WHERE id=NEW.code_id AND kind='course';
 UPDATE access_codes SET consumed_at=unixepoch() WHERE id=NEW.code_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.user_id,'access_code_redeemed','access_code',NEW.code_id);
END;
CREATE TRIGGER code_cancel_guard BEFORE INSERT ON code_cancellations BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM access_codes c JOIN sessions s ON s.user_id=NEW.actor_id JOIN users u ON u.id=s.user_id WHERE c.id=NEW.code_id AND c.revoked_at IS NULL AND s.token_hash=NEW.session_hash AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND u.status='active' AND (
 EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN user_roles r ON r.user_id=u.id WHERE m.id=NEW.mfa_id AND m.session_hash=s.token_hash AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch() AND r.role_code='owner')
 OR (NEW.mfa_id IS NULL AND c.kind='course' AND c.issuer_id=u.id AND c.consumed_at IS NULL AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=u.id AND role_code='instructor'))
 )) THEN RAISE(ABORT,'code_cancel_denied') END;
 -- Course access already redeemed is managed through existing explicit grant revocation.
 SELECT CASE WHEN EXISTS(SELECT 1 FROM access_codes WHERE id=NEW.code_id AND kind='course' AND consumed_at IS NOT NULL) THEN RAISE(ABORT,'code_cancel_denied') END;
END;
CREATE TRIGGER code_cancel_apply AFTER INSERT ON code_cancellations BEGIN
 UPDATE access_codes SET revoked_at=unixepoch() WHERE id=NEW.code_id;
 UPDATE instructor_licenses SET revoked_at=unixepoch() WHERE id=NEW.code_id AND revoked_at IS NULL;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'access_code_cancelled','access_code',NEW.code_id);
END;
CREATE TRIGGER code_redemption_immutable_update BEFORE UPDATE ON code_redemptions BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_redemption_immutable_delete BEFORE DELETE ON code_redemptions BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_cancellation_immutable_update BEFORE UPDATE ON code_cancellations BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_cancellation_immutable_delete BEFORE DELETE ON code_cancellations BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
