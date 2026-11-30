-- V0.6.5: versioned issuance limits, MFA-bound policy changes and atomic enforcement.
-- Separate issuance policy version from renewal-policy version to preserve pending
-- renewal intents when only quotas, duration, validity or lifetime issuance change.
CREATE TABLE code_issuance_policies (
 version TEXT PRIMARY KEY NOT NULL,
 unused_course_cap INTEGER NOT NULL CHECK(typeof(unused_course_cap)='integer' AND unused_course_cap BETWEEN 0 AND 50),
 daily_course_cap INTEGER NOT NULL CHECK(typeof(daily_course_cap)='integer' AND daily_course_cap BETWEEN 0 AND 200),
 validity_days INTEGER NOT NULL CHECK(typeof(validity_days)='integer' AND validity_days BETWEEN 1 AND 30),
 max_duration_days INTEGER NOT NULL CHECK(typeof(max_duration_days)='integer' AND max_duration_days BETWEEN 1 AND 3650),
 instructor_lifetime INTEGER NOT NULL CHECK(instructor_lifetime IN (0,1)),
 course_lifetime INTEGER NOT NULL CHECK(course_lifetime IN (0,1)),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE code_issuance_settings (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 active_version TEXT NOT NULL REFERENCES code_issuance_policies(version) ON DELETE RESTRICT
);
INSERT INTO code_issuance_policies(version,unused_course_cap,daily_course_cap,validity_days,max_duration_days,instructor_lifetime,course_lifetime)
VALUES ('issuance-v1',50,200,30,3650,1,1);
INSERT INTO code_issuance_settings(singleton,active_version) VALUES (1,'issuance-v1');
CREATE TABLE code_policy_changes (
 id TEXT PRIMARY KEY NOT NULL,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 expected_issuance_version TEXT NOT NULL REFERENCES code_issuance_policies(version) ON DELETE RESTRICT,
 expected_renewal_version TEXT NOT NULL REFERENCES code_renewal_policies(version) ON DELETE RESTRICT,
 instructor_enabled INTEGER NOT NULL CHECK(instructor_enabled IN (0,1)),
 course_enabled INTEGER NOT NULL CHECK(course_enabled IN (0,1)),
 unused_course_cap INTEGER NOT NULL CHECK(typeof(unused_course_cap)='integer' AND unused_course_cap BETWEEN 0 AND 50),
 daily_course_cap INTEGER NOT NULL CHECK(typeof(daily_course_cap)='integer' AND daily_course_cap BETWEEN 0 AND 200),
 validity_days INTEGER NOT NULL CHECK(typeof(validity_days)='integer' AND validity_days BETWEEN 1 AND 30),
 max_duration_days INTEGER NOT NULL CHECK(typeof(max_duration_days)='integer' AND max_duration_days BETWEEN 1 AND 3650),
 instructor_lifetime INTEGER NOT NULL CHECK(instructor_lifetime IN (0,1)),
 course_lifetime INTEGER NOT NULL CHECK(course_lifetime IN (0,1)),
 acknowledge_renewal_invalidation INTEGER NOT NULL CHECK(acknowledge_renewal_invalidation IN (0,1)),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER issuance_policy_no_update BEFORE UPDATE ON code_issuance_policies BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER issuance_policy_no_delete BEFORE DELETE ON code_issuance_policies BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_policy_change_no_update BEFORE UPDATE ON code_policy_changes BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_policy_change_no_delete BEFORE DELETE ON code_policy_changes BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_policy_change_guard BEFORE INSERT ON code_policy_changes BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id
 WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active' AND r.role_code='owner' AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch())
 THEN RAISE(ABORT,'code_policy_denied') END;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM code_issuance_settings s JOIN code_issuance_policies p ON p.version=s.active_version CROSS JOIN code_renewal_settings rs JOIN code_renewal_policies rp ON rp.version=rs.active_version
 WHERE s.singleton=1 AND rs.singleton=1 AND p.version=NEW.expected_issuance_version AND rp.version=NEW.expected_renewal_version AND (
 p.unused_course_cap<>NEW.unused_course_cap OR p.daily_course_cap<>NEW.daily_course_cap OR p.validity_days<>NEW.validity_days OR p.max_duration_days<>NEW.max_duration_days OR p.instructor_lifetime<>NEW.instructor_lifetime OR p.course_lifetime<>NEW.course_lifetime OR rp.instructor_enabled<>NEW.instructor_enabled OR rp.course_enabled<>NEW.course_enabled)
 AND ((rp.instructor_enabled=NEW.instructor_enabled AND rp.course_enabled=NEW.course_enabled) OR NEW.acknowledge_renewal_invalidation=1))
 THEN RAISE(ABORT,'code_policy_denied') END;
END;
CREATE TRIGGER code_policy_change_apply AFTER INSERT ON code_policy_changes BEGIN
 INSERT INTO code_issuance_policies(version,unused_course_cap,daily_course_cap,validity_days,max_duration_days,instructor_lifetime,course_lifetime)
 VALUES (NEW.id,NEW.unused_course_cap,NEW.daily_course_cap,NEW.validity_days,NEW.max_duration_days,NEW.instructor_lifetime,NEW.course_lifetime);
 INSERT INTO code_renewal_policies(version,instructor_enabled,course_enabled,mode)
 SELECT NEW.id,NEW.instructor_enabled,NEW.course_enabled,'carry_forward' FROM code_renewal_policies p WHERE p.version=NEW.expected_renewal_version AND (p.instructor_enabled<>NEW.instructor_enabled OR p.course_enabled<>NEW.course_enabled);
 UPDATE code_issuance_settings SET active_version=NEW.id WHERE singleton=1;
 UPDATE code_renewal_settings SET active_version=NEW.id WHERE singleton=1 AND EXISTS(SELECT 1 FROM code_renewal_policies WHERE version=NEW.id);
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'code_policy_changed','code_policy',NEW.id);
END;
-- The existing 0013 hard ceilings, eligibility and account checks remain in force.
-- Settings are enforced at insertion, not only in the UI or in a preceding read.
CREATE TRIGGER code_issuance_policy_guard BEFORE INSERT ON access_codes BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM code_issuance_settings s JOIN code_issuance_policies p ON p.version=s.active_version WHERE s.singleton=1
 AND NEW.expires_at>unixepoch() AND NEW.expires_at<=unixepoch()+p.validity_days*86400
 AND ((NEW.duration_days IS NOT NULL AND NEW.duration_days<=p.max_duration_days) OR (NEW.duration_days IS NULL AND ((NEW.kind='instructor' AND p.instructor_lifetime=1) OR (NEW.kind='course' AND p.course_lifetime=1))))
 AND (NEW.kind='instructor' OR ((SELECT count(*) FROM access_codes c WHERE c.issuer_id=NEW.issuer_id AND c.kind='course' AND c.created_at>=unixepoch()-86400)<p.daily_course_cap
 AND (SELECT count(*) FROM access_codes c WHERE c.issuer_id=NEW.issuer_id AND c.kind='course' AND c.consumed_at IS NULL AND c.revoked_at IS NULL AND c.expires_at>unixepoch())<p.unused_course_cap)))
 THEN RAISE(ABORT,'code_policy_limit_denied') END;
END;
