-- Renewal v1: preserve prior terms, bind renewal to the existing entitlement at issuance.
-- Existing 0013 auth, role, session, course and single-use guards remain intact.
CREATE TABLE code_renewal_policies (
 version TEXT PRIMARY KEY NOT NULL,
 instructor_enabled INTEGER NOT NULL CHECK(instructor_enabled IN (0,1)),
 course_enabled INTEGER NOT NULL CHECK(course_enabled IN (0,1)),
 mode TEXT NOT NULL CHECK(mode IN ('carry_forward')),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE code_renewal_settings (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 active_version TEXT NOT NULL REFERENCES code_renewal_policies(version) ON DELETE RESTRICT
);
INSERT INTO code_renewal_policies(version,instructor_enabled,course_enabled,mode) VALUES ('renewal-v1',1,1,'carry_forward');
INSERT INTO code_renewal_settings(singleton,active_version) VALUES (1,'renewal-v1');
CREATE TABLE code_renewal_intents (
 code_id TEXT PRIMARY KEY NOT NULL REFERENCES access_codes(id) ON DELETE RESTRICT,
 policy_version TEXT NOT NULL REFERENCES code_renewal_policies(version) ON DELETE RESTRICT,
 previous_license_id TEXT REFERENCES instructor_licenses(id) ON DELETE RESTRICT,
 previous_grant_id TEXT REFERENCES enrollment_grants(id) ON DELETE RESTRICT,
 CHECK((previous_license_id IS NOT NULL AND previous_grant_id IS NULL) OR (previous_grant_id IS NOT NULL AND previous_license_id IS NULL))
);
CREATE TABLE code_renewals (
 redemption_id TEXT PRIMARY KEY NOT NULL REFERENCES code_redemptions(id) ON DELETE RESTRICT,
 code_id TEXT NOT NULL UNIQUE REFERENCES access_codes(id) ON DELETE RESTRICT,
 policy_version TEXT NOT NULL REFERENCES code_renewal_policies(version) ON DELETE RESTRICT,
 kind TEXT NOT NULL CHECK(kind IN ('instructor','course')),
 previous_license_id TEXT REFERENCES instructor_licenses(id) ON DELETE RESTRICT,
 previous_grant_id TEXT REFERENCES enrollment_grants(id) ON DELETE RESTRICT,
 license_id TEXT REFERENCES instructor_licenses(id) ON DELETE RESTRICT,
 grant_id TEXT REFERENCES enrollment_grants(id) ON DELETE RESTRICT,
 previous_ends_at INTEGER NOT NULL,
 result_starts_at INTEGER NOT NULL,
 result_ends_at INTEGER CHECK(result_ends_at IS NULL OR result_ends_at>result_starts_at),
 mode TEXT NOT NULL CHECK(mode IN ('extend','restart','separate')),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 CHECK((kind='instructor' AND previous_license_id IS NOT NULL AND license_id IS NOT NULL AND previous_grant_id IS NULL AND grant_id IS NULL) OR (kind='course' AND previous_grant_id IS NOT NULL AND grant_id IS NOT NULL AND previous_license_id IS NULL AND license_id IS NULL))
);
CREATE TRIGGER code_renewal_policy_immutable_update BEFORE UPDATE ON code_renewal_policies BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_renewal_policy_immutable_delete BEFORE DELETE ON code_renewal_policies BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_renewal_intent_immutable_update BEFORE UPDATE ON code_renewal_intents BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_renewal_intent_immutable_delete BEFORE DELETE ON code_renewal_intents BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_renewal_immutable_update BEFORE UPDATE ON code_renewals BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
CREATE TRIGGER code_renewal_immutable_delete BEFORE DELETE ON code_renewals BEGIN SELECT RAISE(ABORT,'code_audit_immutable'); END;
-- Capture the exact prior entitlement, including scheduled finite grants. Do not silently renew a different grant later.
CREATE TRIGGER code_renewal_issue_intent AFTER INSERT ON access_codes BEGIN
 INSERT INTO code_renewal_intents(code_id,policy_version,previous_license_id)
 SELECT NEW.id,s.active_version,l.id FROM code_renewal_settings s JOIN instructor_licenses l ON l.id=(SELECT l.id FROM instructor_licenses l WHERE l.user_id=NEW.recipient_id AND l.revoked_at IS NULL AND (l.ends_at IS NULL OR l.ends_at>unixepoch()) ORDER BY l.ends_at IS NULL DESC,l.ends_at DESC,l.id LIMIT 1) WHERE s.singleton=1 AND NEW.kind='instructor';
 INSERT INTO code_renewal_intents(code_id,policy_version,previous_grant_id)
 SELECT NEW.id,s.active_version,g.id FROM code_renewal_settings s JOIN enrollment_grants g ON g.id=(SELECT g.id FROM enrollment_grants g WHERE g.user_id=NEW.recipient_id AND g.course_id=NEW.course_id AND g.revoked_at IS NULL AND (g.ends_at IS NULL OR g.ends_at>unixepoch()) ORDER BY g.ends_at IS NULL DESC,g.ends_at DESC,g.id LIMIT 1) WHERE s.singleton=1 AND NEW.kind='course';
 -- Permanent rights cannot be renewed, and missing/disabled policy fails closed for overlaps.
 SELECT CASE WHEN NEW.kind='instructor' AND (SELECT l.id FROM instructor_licenses l WHERE l.user_id=NEW.recipient_id AND l.revoked_at IS NULL AND (l.ends_at IS NULL OR l.ends_at>unixepoch()) ORDER BY l.ends_at IS NULL DESC,l.ends_at DESC,l.id LIMIT 1) IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM code_renewal_intents i JOIN code_renewal_policies p ON p.version=i.policy_version JOIN instructor_licenses l ON l.id=i.previous_license_id WHERE i.code_id=NEW.id AND p.instructor_enabled=1 AND p.mode='carry_forward' AND l.ends_at IS NOT NULL
 ) THEN RAISE(ABORT,'code_issue_denied') END;
 SELECT CASE WHEN NEW.kind='course' AND (SELECT g.id FROM enrollment_grants g WHERE g.user_id=NEW.recipient_id AND g.course_id=NEW.course_id AND g.revoked_at IS NULL AND (g.ends_at IS NULL OR g.ends_at>unixepoch()) ORDER BY g.ends_at IS NULL DESC,g.ends_at DESC,g.id LIMIT 1) IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM code_renewal_intents i JOIN code_renewal_policies p ON p.version=i.policy_version JOIN enrollment_grants g ON g.id=i.previous_grant_id WHERE i.code_id=NEW.id AND p.course_enabled=1 AND p.mode='carry_forward' AND g.ends_at IS NOT NULL
 ) THEN RAISE(ABORT,'code_issue_denied') END;
END;
DROP TRIGGER redemption_guard;
CREATE TRIGGER redemption_guard BEFORE INSERT ON code_redemptions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM access_codes c JOIN sessions s ON s.user_id=NEW.user_id JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id WHERE c.id=NEW.code_id AND c.recipient_id=NEW.user_id AND c.consumed_at IS NULL AND c.revoked_at IS NULL AND c.expires_at>unixepoch() AND u.status='active' AND r.role_code='student' AND s.token_hash=NEW.session_hash AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
 AND ((c.kind='instructor' AND EXISTS(SELECT 1 FROM instructor_profiles ip JOIN user_roles ir ON ir.user_id=ip.user_id WHERE ip.user_id=u.id AND ip.verification_status='approved' AND ir.role_code='instructor'))
 OR (c.kind='course' AND EXISTS(SELECT 1 FROM courses co JOIN academies a ON a.id=co.academy_id JOIN instructor_profiles ip ON ip.user_id=a.owner_id JOIN users teacher ON teacher.id=a.owner_id JOIN user_roles ir ON ir.user_id=teacher.id WHERE co.id=c.course_id AND co.status='published' AND a.status='active' AND a.owner_id=c.issuer_id AND teacher.status='active' AND ip.verification_status='approved' AND ir.role_code='instructor') AND EXISTS(SELECT 1 FROM instructor_licenses l WHERE l.user_id=c.issuer_id AND l.revoked_at IS NULL AND l.starts_at<=unixepoch() AND (l.ends_at IS NULL OR l.ends_at>unixepoch()))))
 ) THEN RAISE(ABORT,'code_redeem_denied') END;

 -- Legacy codes without a recorded intent cannot extend a newly overlapping entitlement.
 SELECT CASE WHEN EXISTS(SELECT 1 FROM access_codes c WHERE c.id=NEW.code_id AND (
 (c.kind='instructor' AND (SELECT l.id FROM instructor_licenses l WHERE l.user_id=NEW.user_id AND l.revoked_at IS NULL AND (l.ends_at IS NULL OR l.ends_at>unixepoch()) ORDER BY l.ends_at IS NULL DESC,l.ends_at DESC,l.id LIMIT 1) IS NOT NULL AND (SELECT l.id FROM instructor_licenses l WHERE l.user_id=NEW.user_id AND l.revoked_at IS NULL AND (l.ends_at IS NULL OR l.ends_at>unixepoch()) ORDER BY l.ends_at IS NULL DESC,l.ends_at DESC,l.id LIMIT 1) IS NOT (SELECT previous_license_id FROM code_renewal_intents WHERE code_id=NEW.code_id))
 OR (c.kind='course' AND (SELECT g.id FROM enrollment_grants g WHERE g.user_id=NEW.user_id AND g.course_id=c.course_id AND g.revoked_at IS NULL AND (g.ends_at IS NULL OR g.ends_at>unixepoch()) ORDER BY g.ends_at IS NULL DESC,g.ends_at DESC,g.id LIMIT 1) IS NOT NULL AND (SELECT g.id FROM enrollment_grants g WHERE g.user_id=NEW.user_id AND g.course_id=c.course_id AND g.revoked_at IS NULL AND (g.ends_at IS NULL OR g.ends_at>unixepoch()) ORDER BY g.ends_at IS NULL DESC,g.ends_at DESC,g.id LIMIT 1) IS NOT (SELECT previous_grant_id FROM code_renewal_intents WHERE code_id=NEW.code_id))
 )) THEN RAISE(ABORT,'code_redeem_denied') END;
 -- An intent survives normal expiry but not revocation, a lifetime upgrade elsewhere, or a policy change.
 SELECT CASE WHEN EXISTS(SELECT 1 FROM code_renewal_intents i WHERE i.code_id=NEW.code_id AND NOT EXISTS(
  SELECT 1 FROM code_renewal_settings s JOIN code_renewal_policies p ON p.version=s.active_version
  WHERE s.singleton=1 AND p.version=i.policy_version AND p.mode='carry_forward' AND (
   (i.previous_license_id IS NOT NULL AND p.instructor_enabled=1 AND EXISTS(SELECT 1 FROM instructor_licenses l WHERE l.id=i.previous_license_id AND l.user_id=NEW.user_id AND l.revoked_at IS NULL AND l.ends_at IS NOT NULL))
   OR (i.previous_grant_id IS NOT NULL AND p.course_enabled=1 AND EXISTS(SELECT 1 FROM enrollment_grants g JOIN access_codes c ON c.id=NEW.code_id WHERE g.id=i.previous_grant_id AND g.user_id=NEW.user_id AND g.course_id=c.course_id AND g.revoked_at IS NULL AND g.ends_at IS NOT NULL))
  )
 )) THEN RAISE(ABORT,'code_redeem_denied') END;
END;
DROP TRIGGER redemption_apply;
CREATE TRIGGER redemption_apply AFTER INSERT ON code_redemptions BEGIN
 -- No active code-origin instructor license: start a new term at redemption, preserving history.
 INSERT INTO instructor_licenses(id,user_id,starts_at,ends_at)
 SELECT c.id,NEW.user_id,unixepoch(),CASE WHEN c.duration_days IS NULL THEN NULL ELSE unixepoch()+c.duration_days*86400 END FROM access_codes c WHERE c.id=NEW.code_id AND c.kind='instructor' AND NOT EXISTS(SELECT 1 FROM code_renewal_intents i JOIN instructor_licenses l ON l.id=i.previous_license_id WHERE i.code_id=NEW.code_id AND l.revoked_at IS NULL AND l.ends_at>unixepoch());
 -- Never modify a non-code grant (purchase/free/manual elsewhere). Append an independent manual term after its expiry.
 INSERT INTO enrollment_grants(id,user_id,course_id,source,source_ref,starts_at,ends_at)
 SELECT c.id,NEW.user_id,c.course_id,'manual',c.id,max(unixepoch(),COALESCE((SELECT g.ends_at FROM code_renewal_intents i JOIN enrollment_grants g ON g.id=i.previous_grant_id WHERE i.code_id=NEW.code_id),unixepoch())),CASE WHEN c.duration_days IS NULL THEN NULL ELSE max(unixepoch(),COALESCE((SELECT g.ends_at FROM code_renewal_intents i JOIN enrollment_grants g ON g.id=i.previous_grant_id WHERE i.code_id=NEW.code_id),unixepoch()))+c.duration_days*86400 END FROM access_codes c WHERE c.id=NEW.code_id AND c.kind='course' AND NOT EXISTS(SELECT 1 FROM code_renewal_intents i JOIN enrollment_grants g ON g.id=i.previous_grant_id WHERE i.code_id=NEW.code_id AND g.revoked_at IS NULL AND g.ends_at>unixepoch() AND g.source='manual' AND g.source_ref=g.id AND EXISTS(SELECT 1 FROM access_codes original WHERE original.id=g.id AND original.kind='course' AND original.consumed_at IS NOT NULL));
 INSERT INTO code_renewals(redemption_id,code_id,policy_version,kind,previous_license_id,license_id,previous_ends_at,result_starts_at,result_ends_at,mode)
 SELECT NEW.id,c.id,i.policy_version,'instructor',l.id,CASE WHEN l.ends_at>unixepoch() THEN l.id ELSE c.id END,l.ends_at,CASE WHEN l.ends_at>unixepoch() THEN l.starts_at ELSE unixepoch() END,CASE WHEN c.duration_days IS NULL THEN NULL ELSE max(unixepoch(),l.ends_at)+c.duration_days*86400 END,CASE WHEN l.ends_at>unixepoch() THEN 'extend' ELSE 'restart' END
 FROM access_codes c JOIN code_renewal_intents i ON i.code_id=c.id JOIN instructor_licenses l ON l.id=i.previous_license_id WHERE c.id=NEW.code_id AND c.kind='instructor';
 INSERT INTO code_renewals(redemption_id,code_id,policy_version,kind,previous_grant_id,grant_id,previous_ends_at,result_starts_at,result_ends_at,mode)
 SELECT NEW.id,c.id,i.policy_version,'course',g.id,CASE WHEN g.ends_at>unixepoch() AND g.source='manual' AND g.source_ref=g.id AND EXISTS(SELECT 1 FROM access_codes original WHERE original.id=g.id AND original.kind='course' AND original.consumed_at IS NOT NULL) THEN g.id ELSE c.id END,g.ends_at,CASE WHEN g.ends_at>unixepoch() AND g.source='manual' AND g.source_ref=g.id AND EXISTS(SELECT 1 FROM access_codes original WHERE original.id=g.id AND original.kind='course' AND original.consumed_at IS NOT NULL) THEN g.starts_at ELSE max(unixepoch(),g.ends_at) END,CASE WHEN c.duration_days IS NULL THEN NULL ELSE max(unixepoch(),g.ends_at)+c.duration_days*86400 END,CASE WHEN g.ends_at<=unixepoch() THEN 'restart' WHEN g.source='manual' AND g.source_ref=g.id AND EXISTS(SELECT 1 FROM access_codes original WHERE original.id=g.id AND original.kind='course' AND original.consumed_at IS NOT NULL) THEN 'extend' ELSE 'separate' END
 FROM access_codes c JOIN code_renewal_intents i ON i.code_id=c.id JOIN enrollment_grants g ON g.id=i.previous_grant_id WHERE c.id=NEW.code_id AND c.kind='course';
 UPDATE instructor_licenses SET ends_at=(SELECT result_ends_at FROM code_renewals WHERE redemption_id=NEW.id)
 WHERE id=(SELECT license_id FROM code_renewals WHERE redemption_id=NEW.id AND mode='extend');
 UPDATE enrollment_grants SET ends_at=(SELECT result_ends_at FROM code_renewals WHERE redemption_id=NEW.id)
 WHERE id=(SELECT grant_id FROM code_renewals WHERE redemption_id=NEW.id AND mode='extend');
 UPDATE access_codes SET consumed_at=unixepoch() WHERE id=NEW.code_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.user_id,CASE WHEN EXISTS(SELECT 1 FROM code_renewals WHERE redemption_id=NEW.id) THEN 'access_code_renewed' ELSE 'access_code_redeemed' END,'access_code',NEW.code_id);
END;
DROP TRIGGER code_cancel_apply;
CREATE TRIGGER code_cancel_apply AFTER INSERT ON code_cancellations BEGIN
 UPDATE access_codes SET revoked_at=unixepoch() WHERE id=NEW.code_id;
 -- A redeemed renewal code revokes its canonical instructor license, not a different later term.
 UPDATE instructor_licenses SET revoked_at=unixepoch() WHERE id=COALESCE((SELECT license_id FROM code_renewals WHERE code_id=NEW.code_id AND kind='instructor'),NEW.code_id) AND revoked_at IS NULL;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'access_code_cancelled','access_code',NEW.code_id);
END;
