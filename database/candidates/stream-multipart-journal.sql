-- Source-only candidate; apply AFTER stream-quarantine.sql and current core migrations.
-- All records are append-only. A missing receipt is an uncertainty, never a retry permission.
CREATE TABLE multipart_reservations (
 id TEXT PRIMARY KEY NOT NULL CHECK(length(id) BETWEEN 1 AND 128 AND id NOT GLOB '*[^A-Za-z0-9_-]*'),
 lesson_id TEXT NOT NULL UNIQUE REFERENCES lessons(id) ON DELETE RESTRICT,
 owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 object_key TEXT NOT NULL UNIQUE CHECK(object_key='quarantine/multipart/'||id||'.mp4'),
 bytes INTEGER NOT NULL CHECK(typeof(bytes)='integer' AND bytes BETWEEN 8388609 AND 536870912),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 manifest TEXT NOT NULL CHECK(length(manifest)<=16384 AND json_valid(manifest)),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 expires_at INTEGER NOT NULL
);
CREATE INDEX multipart_owner_time ON multipart_reservations(owner_id,created_at);
CREATE VIEW multipart_eligible_sessions AS
 SELECT l.id AS lesson_id,u.id AS owner_id,s.token_hash AS session_hash
 FROM lessons l JOIN courses c ON c.id=l.course_id JOIN academies a ON a.id=c.academy_id
 JOIN users u ON u.id=a.owner_id JOIN instructor_profiles ip ON ip.user_id=u.id
 JOIN user_roles r ON r.user_id=u.id AND r.role_code='instructor'
 JOIN sessions s ON s.user_id=u.id
 WHERE l.kind='video' AND c.status='draft' AND a.status IN ('draft','active') AND u.status='active'
 AND ip.verification_status='approved' AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
 AND EXISTS(SELECT 1 FROM instructor_licenses lic WHERE lic.user_id=u.id AND lic.revoked_at IS NULL AND lic.starts_at<=unixepoch() AND (lic.ends_at IS NULL OR lic.ends_at>unixepoch()));
CREATE TRIGGER multipart_reserve_guard BEFORE INSERT ON multipart_reservations BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NEW.expires_at<=unixepoch() OR NEW.expires_at>unixepoch()+86400
 OR NOT EXISTS(SELECT 1 FROM multipart_eligible_sessions e WHERE e.lesson_id=NEW.lesson_id AND e.owner_id=NEW.owner_id AND e.session_hash=NEW.session_hash)
 OR EXISTS(SELECT 1 FROM stream_upload_attempts WHERE lesson_id=NEW.lesson_id)
 OR EXISTS(SELECT 1 FROM assets WHERE lesson_id=NEW.lesson_id)
 THEN RAISE(ABORT,'multipart_reservation_denied') END;
 -- Conservative candidate caps: include uncertain and completed reservations, no automatic reclaim.
 SELECT CASE WHEN (SELECT count(*) FROM multipart_reservations WHERE owner_id=NEW.owner_id AND created_at>=unixepoch()-86400)>=4
 OR (SELECT COALESCE(sum(bytes),0) FROM multipart_reservations WHERE owner_id=NEW.owner_id AND created_at>=unixepoch()-86400)+NEW.bytes>1073741824
 OR (SELECT COALESCE(sum(bytes),0) FROM multipart_reservations WHERE created_at>=unixepoch()-86400)+NEW.bytes>4294967296
 OR (SELECT COALESCE(sum(bytes),0) FROM multipart_reservations WHERE owner_id=NEW.owner_id)+NEW.bytes>2147483648
 OR (SELECT COALESCE(sum(bytes),0) FROM multipart_reservations)+NEW.bytes>8589934592
 THEN RAISE(ABORT,'multipart_quota_denied') END;
 SELECT CASE WHEN json_valid(NEW.manifest)<>1 THEN RAISE(ABORT,'multipart_manifest_denied') END;
 SELECT CASE WHEN json_type(NEW.manifest)<>'array' OR json_array_length(NEW.manifest)<>(NEW.bytes+8388607)/8388608 THEN RAISE(ABORT,'multipart_manifest_denied') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.manifest) j WHERE j.type<>'object'
 OR COALESCE(json_type(j.value,'$.partNumber'),'')<>'integer'
 OR json_extract(j.value,'$.partNumber')<>CAST(j.key AS INTEGER)+1
 OR COALESCE(json_type(j.value,'$.bytes'),'')<>'integer'
 OR json_extract(j.value,'$.bytes')<>min(8388608,NEW.bytes-CAST(j.key AS INTEGER)*8388608)
 OR COALESCE(json_type(j.value,'$.sha256'),'')<>'text'
 OR length(json_extract(j.value,'$.sha256'))<>64 OR json_extract(j.value,'$.sha256') GLOB '*[^0-9a-f]*')
 THEN RAISE(ABORT,'multipart_manifest_denied') END;
END;
CREATE TRIGGER multipart_small_upload_exclusion BEFORE INSERT ON stream_upload_attempts
 WHEN EXISTS(SELECT 1 FROM multipart_reservations WHERE lesson_id=NEW.lesson_id)
 BEGIN SELECT RAISE(ABORT,'stream_upload_denied'); END;
CREATE VIEW multipart_expected_parts AS
 SELECT r.id AS reservation_id,CAST(j.key AS INTEGER)+1 AS part_number,
 json_extract(j.value,'$.bytes') AS bytes,json_extract(j.value,'$.sha256') AS sha256
 FROM multipart_reservations r,json_each(r.manifest) j;
-- Intent is reserved before external createMultipartUpload. Its one receipt is server-only.
CREATE TABLE multipart_storage_receipts (
 reservation_id TEXT PRIMARY KEY NOT NULL REFERENCES multipart_reservations(id) ON DELETE RESTRICT,
 upload_id TEXT NOT NULL UNIQUE CHECK(length(upload_id) BETWEEN 1 AND 2048),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER multipart_storage_receipt_guard BEFORE INSERT ON multipart_storage_receipts BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NOT EXISTS(SELECT 1 FROM multipart_reservations r WHERE r.id=NEW.reservation_id AND r.expires_at>unixepoch())
 THEN RAISE(ABORT,'multipart_storage_denied') END;
END;
CREATE TABLE multipart_part_claims (
 id TEXT PRIMARY KEY NOT NULL,
 reservation_id TEXT NOT NULL REFERENCES multipart_reservations(id) ON DELETE RESTRICT,
 part_number INTEGER NOT NULL CHECK(typeof(part_number)='integer' AND part_number BETWEEN 1 AND 64),
 session_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 lease_until INTEGER NOT NULL,
 UNIQUE(reservation_id,part_number)
);
CREATE TABLE multipart_part_receipts (
 claim_id TEXT PRIMARY KEY NOT NULL REFERENCES multipart_part_claims(id) ON DELETE RESTRICT,
 bytes INTEGER NOT NULL CHECK(typeof(bytes)='integer' AND bytes BETWEEN 1 AND 8388608),
 sha256 TEXT NOT NULL CHECK(length(sha256)=64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
 etag TEXT NOT NULL CHECK(length(etag) BETWEEN 1 AND 128 AND etag NOT GLOB '*[^A-Za-z0-9_-]*'),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER multipart_part_claim_guard BEFORE INSERT ON multipart_part_claims BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NEW.lease_until<=unixepoch() OR NEW.lease_until>unixepoch()+120
 OR NOT EXISTS(SELECT 1 FROM multipart_reservations r JOIN multipart_storage_receipts sr ON sr.reservation_id=r.id
 JOIN multipart_expected_parts p ON p.reservation_id=r.id AND p.part_number=NEW.part_number
 JOIN multipart_eligible_sessions e ON e.lesson_id=r.lesson_id AND e.owner_id=r.owner_id AND e.session_hash=NEW.session_hash
 WHERE r.id=NEW.reservation_id AND r.expires_at>=NEW.lease_until)
 OR EXISTS(SELECT 1 FROM multipart_part_claims c LEFT JOIN multipart_part_receipts pr ON pr.claim_id=c.id WHERE c.reservation_id=NEW.reservation_id AND pr.claim_id IS NULL)
 THEN RAISE(ABORT,'multipart_claim_denied') END;
END;
CREATE TRIGGER multipart_part_receipt_guard BEFORE INSERT ON multipart_part_receipts BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NOT EXISTS(SELECT 1 FROM multipart_part_claims c JOIN multipart_reservations r ON r.id=c.reservation_id
 JOIN multipart_expected_parts p ON p.reservation_id=r.id AND p.part_number=c.part_number
 WHERE c.id=NEW.claim_id AND c.lease_until>unixepoch() AND r.expires_at>unixepoch() AND p.bytes=NEW.bytes AND p.sha256=NEW.sha256)
 THEN RAISE(ABORT,'multipart_receipt_denied') END;
END;
CREATE TABLE multipart_completion_intents (
 reservation_id TEXT PRIMARY KEY NOT NULL REFERENCES multipart_reservations(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER multipart_completion_guard BEFORE INSERT ON multipart_completion_intents BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NOT EXISTS(SELECT 1 FROM multipart_reservations r
 JOIN multipart_storage_receipts sr ON sr.reservation_id=r.id
 JOIN multipart_eligible_sessions e ON e.lesson_id=r.lesson_id AND e.owner_id=r.owner_id AND e.session_hash=NEW.session_hash
 WHERE r.id=NEW.reservation_id AND r.expires_at>unixepoch()
 AND NOT EXISTS(SELECT 1 FROM multipart_expected_parts p LEFT JOIN multipart_part_claims c ON c.reservation_id=p.reservation_id AND c.part_number=p.part_number
 LEFT JOIN multipart_part_receipts pr ON pr.claim_id=c.id WHERE p.reservation_id=r.id AND pr.claim_id IS NULL))
 THEN RAISE(ABORT,'multipart_completion_denied') END;
END;
CREATE VIEW multipart_completion_parts AS
 SELECT c.reservation_id,c.part_number,pr.etag,pr.bytes,pr.sha256 FROM multipart_part_claims c JOIN multipart_part_receipts pr ON pr.claim_id=c.id;
CREATE TRIGGER multipart_reserve_audit AFTER INSERT ON multipart_reservations BEGIN
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.owner_id,'multipart_reserved','lesson',NEW.lesson_id);
END;
CREATE TRIGGER multipart_reservations_no_update BEFORE UPDATE ON multipart_reservations BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_reservations_no_delete BEFORE DELETE ON multipart_reservations BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_storage_receipts_no_update BEFORE UPDATE ON multipart_storage_receipts BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_storage_receipts_no_delete BEFORE DELETE ON multipart_storage_receipts BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_part_claims_no_update BEFORE UPDATE ON multipart_part_claims BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_part_claims_no_delete BEFORE DELETE ON multipart_part_claims BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_part_receipts_no_update BEFORE UPDATE ON multipart_part_receipts BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_part_receipts_no_delete BEFORE DELETE ON multipart_part_receipts BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_completion_intents_no_update BEFORE UPDATE ON multipart_completion_intents BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_completion_intents_no_delete BEFORE DELETE ON multipart_completion_intents BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;

CREATE TABLE multipart_completion_receipts (
 reservation_id TEXT PRIMARY KEY NOT NULL REFERENCES multipart_completion_intents(reservation_id) ON DELETE RESTRICT,
 bytes INTEGER NOT NULL CHECK(typeof(bytes)='integer' AND bytes BETWEEN 8388609 AND 536870912),
 etag TEXT NOT NULL CHECK(length(etag) BETWEEN 1 AND 128 AND etag NOT GLOB '*[^A-Za-z0-9_-]*'),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER multipart_completion_receipt_guard BEFORE INSERT ON multipart_completion_receipts BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NOT EXISTS(SELECT 1 FROM multipart_reservations r JOIN multipart_completion_intents i ON i.reservation_id=r.id WHERE r.id=NEW.reservation_id AND r.bytes=NEW.bytes)
 THEN RAISE(ABORT,'multipart_completion_receipt_denied') END;
END;
CREATE TRIGGER multipart_completion_receipt_no_update BEFORE UPDATE ON multipart_completion_receipts BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_completion_receipt_no_delete BEFORE DELETE ON multipart_completion_receipts BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;

-- Owner recovery is non-destructive. A freeze does not cancel an in-flight provider call.
CREATE TABLE multipart_owner_actions (
 id TEXT PRIMARY KEY NOT NULL,
 reservation_id TEXT NOT NULL REFERENCES multipart_reservations(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('freeze','recover_completion')),
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 observed_bytes INTEGER,
 observed_etag TEXT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 UNIQUE(reservation_id,action),
 CHECK((action='freeze' AND observed_bytes IS NULL AND observed_etag IS NULL) OR
 (action='recover_completion' AND observed_bytes IS NOT NULL AND observed_etag IS NOT NULL AND length(observed_etag) BETWEEN 1 AND 128 AND observed_etag NOT GLOB '*[^A-Za-z0-9_-]*'))
);
CREATE TRIGGER multipart_owner_action_guard BEFORE INSERT ON multipart_owner_actions BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NOT EXISTS(
 SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id AND ur.role_code='owner'
 WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active'
 AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch())
 OR NOT EXISTS(SELECT 1 FROM multipart_reservations r WHERE r.id=NEW.reservation_id AND r.owner_id<>NEW.actor_id)
 THEN RAISE(ABORT,'multipart_owner_denied') END;
 SELECT CASE WHEN NEW.action='recover_completion' AND NOT EXISTS(
 SELECT 1 FROM multipart_reservations r JOIN multipart_completion_intents i ON i.reservation_id=r.id
 WHERE r.id=NEW.reservation_id AND r.bytes=NEW.observed_bytes
 AND NOT EXISTS(SELECT 1 FROM multipart_completion_receipts x WHERE x.reservation_id=r.id)
 AND NOT EXISTS(SELECT 1 FROM multipart_owner_actions x WHERE x.reservation_id=r.id AND x.action='freeze'))
 THEN RAISE(ABORT,'multipart_owner_denied') END;
END;
CREATE TRIGGER multipart_owner_action_audit AFTER INSERT ON multipart_owner_actions BEGIN
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'multipart_'||NEW.action,'upload',NEW.reservation_id);
END;
CREATE TRIGGER multipart_owner_action_no_update BEFORE UPDATE ON multipart_owner_actions BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_owner_action_no_delete BEFORE DELETE ON multipart_owner_actions BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
-- Freeze blocks new external mutation claims but still records receipts of already-started operations.
CREATE TRIGGER multipart_frozen_part BEFORE INSERT ON multipart_part_claims WHEN EXISTS(
 SELECT 1 FROM multipart_owner_actions a WHERE a.reservation_id=NEW.reservation_id AND a.action='freeze')
 BEGIN SELECT RAISE(ABORT,'multipart_claim_denied'); END;
CREATE TRIGGER multipart_frozen_completion BEFORE INSERT ON multipart_completion_intents WHEN EXISTS(
 SELECT 1 FROM multipart_owner_actions a WHERE a.reservation_id=NEW.reservation_id AND a.action='freeze')
 BEGIN SELECT RAISE(ABORT,'multipart_completion_denied'); END;
CREATE VIEW multipart_quarantined_objects AS
 SELECT r.id AS reservation_id,r.object_key,r.bytes,r.sha256,COALESCE(x.etag,a.observed_etag) AS etag
 FROM multipart_reservations r LEFT JOIN multipart_completion_receipts x ON x.reservation_id=r.id
 LEFT JOIN multipart_owner_actions a ON a.reservation_id=r.id AND a.action='recover_completion'
 WHERE (x.reservation_id IS NOT NULL OR a.id IS NOT NULL)
 AND (x.etag IS NULL OR a.observed_etag IS NULL OR x.etag=a.observed_etag)
 AND NOT EXISTS(SELECT 1 FROM multipart_owner_actions f WHERE f.reservation_id=r.id AND f.action='freeze');

-- Integrity jobs are durable, separate from HTTP requests and from malware/codec approval.
CREATE TABLE multipart_integrity_jobs (
 id TEXT PRIMARY KEY NOT NULL,
 reservation_id TEXT NOT NULL UNIQUE REFERENCES multipart_reservations(id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 session_hash TEXT NOT NULL,
 mfa_id TEXT NOT NULL,
 bytes INTEGER NOT NULL,
 sha256 TEXT NOT NULL,
 etag TEXT NOT NULL,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER multipart_integrity_job_guard BEFORE INSERT ON multipart_integrity_jobs BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NOT EXISTS(
 SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id AND ur.role_code='owner'
 WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active'
 AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch())
 OR NOT EXISTS(SELECT 1 FROM multipart_quarantined_objects q JOIN multipart_reservations r ON r.id=q.reservation_id WHERE q.reservation_id=NEW.reservation_id AND r.owner_id<>NEW.actor_id AND q.bytes=NEW.bytes AND q.sha256=NEW.sha256 AND q.etag=NEW.etag)
 THEN RAISE(ABORT,'multipart_integrity_job_denied') END;
END;
CREATE TABLE multipart_integrity_claims (
 job_id TEXT PRIMARY KEY NOT NULL REFERENCES multipart_integrity_jobs(id) ON DELETE RESTRICT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER multipart_integrity_claim_guard BEFORE INSERT ON multipart_integrity_claims BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NOT EXISTS(SELECT 1 FROM multipart_integrity_jobs j JOIN multipart_quarantined_objects q ON q.reservation_id=j.reservation_id AND q.etag=j.etag AND q.sha256=j.sha256 AND q.bytes=j.bytes WHERE j.id=NEW.job_id)
 THEN RAISE(ABORT,'multipart_integrity_claim_denied') END;
END;
CREATE TABLE multipart_integrity_results (
 job_id TEXT PRIMARY KEY NOT NULL REFERENCES multipart_integrity_claims(job_id) ON DELETE RESTRICT,
 outcome TEXT NOT NULL CHECK(outcome IN ('verified','unverified')),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER multipart_integrity_result_guard BEFORE INSERT ON multipart_integrity_results BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR (NEW.outcome='verified' AND NOT EXISTS(SELECT 1 FROM multipart_integrity_jobs j JOIN multipart_quarantined_objects q ON q.reservation_id=j.reservation_id AND q.etag=j.etag AND q.sha256=j.sha256 AND q.bytes=j.bytes WHERE j.id=NEW.job_id))
 THEN RAISE(ABORT,'multipart_integrity_result_denied') END;
END;
CREATE TRIGGER multipart_integrity_job_audit AFTER INSERT ON multipart_integrity_jobs BEGIN
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'multipart_integrity_queued','upload',NEW.reservation_id);
END;
CREATE TRIGGER multipart_integrity_jobs_no_update BEFORE UPDATE ON multipart_integrity_jobs BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_integrity_jobs_no_delete BEFORE DELETE ON multipart_integrity_jobs BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_integrity_claims_no_update BEFORE UPDATE ON multipart_integrity_claims BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_integrity_claims_no_delete BEFORE DELETE ON multipart_integrity_claims BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_integrity_results_no_update BEFORE UPDATE ON multipart_integrity_results BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_integrity_results_no_delete BEFORE DELETE ON multipart_integrity_results BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;


-- One outstanding integrity claim globally. A stalled job intentionally blocks new
-- claims until an independently authorized recovery policy exists; no blind takeover.
CREATE TRIGGER multipart_integrity_serial_guard BEFORE INSERT ON multipart_integrity_claims
 WHEN EXISTS(SELECT 1 FROM multipart_integrity_claims c LEFT JOIN multipart_integrity_results r ON r.job_id=c.job_id WHERE r.job_id IS NULL)
 BEGIN SELECT RAISE(ABORT,'multipart_integrity_busy'); END;
CREATE VIEW multipart_integrity_watchdog AS
 SELECT j.id AS job_id,j.reservation_id,j.created_at AS queued_at,c.created_at AS claimed_at,
 CASE WHEN r.job_id IS NOT NULL THEN r.outcome
 WHEN c.job_id IS NOT NULL AND c.created_at<=unixepoch()-240 THEN 'stalled_reconciliation_required'
 WHEN c.job_id IS NOT NULL THEN 'running_unconfirmed'
 WHEN q.reservation_id IS NULL THEN 'blocked_frozen_or_changed'
 ELSE 'queued' END AS status
 FROM multipart_integrity_jobs j LEFT JOIN multipart_integrity_claims c ON c.job_id=j.id
 LEFT JOIN multipart_integrity_results r ON r.job_id=j.id LEFT JOIN multipart_quarantined_objects q
 ON q.reservation_id=j.reservation_id AND q.etag=j.etag AND q.sha256=j.sha256 AND q.bytes=j.bytes;

-- Internal operational view: no storage keys, provider upload IDs, session hashes or raw digests.
-- This is NOT a readiness or publication verdict; completion itself remains unconfirmed.
CREATE VIEW multipart_journal_status AS
 SELECT r.id AS reservation_id,r.lesson_id,r.owner_id,r.bytes,r.expires_at,
 (SELECT count(*) FROM multipart_expected_parts p WHERE p.reservation_id=r.id) AS expected_parts,
 (SELECT count(*) FROM multipart_completion_parts p WHERE p.reservation_id=r.id) AS received_parts,
 CASE
 WHEN EXISTS(SELECT 1 FROM multipart_owner_actions f WHERE f.reservation_id=r.id AND f.action='freeze') THEN 'frozen_reconciliation_required'
 WHEN EXISTS(SELECT 1 FROM multipart_integrity_jobs j JOIN multipart_integrity_results x ON x.job_id=j.id WHERE j.reservation_id=r.id AND x.outcome='verified') THEN 'integrity_verified_scan_required'
 WHEN EXISTS(SELECT 1 FROM multipart_integrity_jobs j JOIN multipart_integrity_results x ON x.job_id=j.id WHERE j.reservation_id=r.id AND x.outcome='unverified') THEN 'integrity_unverified_reconciliation_required'
 WHEN EXISTS(SELECT 1 FROM multipart_integrity_jobs j JOIN multipart_integrity_claims x ON x.job_id=j.id WHERE j.reservation_id=r.id) THEN 'integrity_check_unconfirmed'
 WHEN EXISTS(SELECT 1 FROM multipart_integrity_jobs j WHERE j.reservation_id=r.id) THEN 'integrity_queued'
 WHEN EXISTS(SELECT 1 FROM multipart_quarantined_objects x WHERE x.reservation_id=r.id) THEN 'quarantined_integrity_pending'
 WHEN EXISTS(SELECT 1 FROM multipart_completion_intents i WHERE i.reservation_id=r.id) THEN 'completion_unconfirmed'
 WHEN r.expires_at<=unixepoch() THEN 'expired_reconciliation_required'
 WHEN NOT EXISTS(SELECT 1 FROM multipart_storage_receipts s WHERE s.reservation_id=r.id) THEN 'storage_creation_unconfirmed'
 WHEN EXISTS(SELECT 1 FROM multipart_part_claims c LEFT JOIN multipart_part_receipts p ON p.claim_id=c.id WHERE c.reservation_id=r.id AND p.claim_id IS NULL AND c.lease_until<=unixepoch()) THEN 'part_write_uncertain'
 WHEN EXISTS(SELECT 1 FROM multipart_part_claims c LEFT JOIN multipart_part_receipts p ON p.claim_id=c.id WHERE c.reservation_id=r.id AND p.claim_id IS NULL) THEN 'part_write_unconfirmed'
 WHEN NOT EXISTS(SELECT 1 FROM multipart_expected_parts p LEFT JOIN multipart_completion_parts x ON x.reservation_id=p.reservation_id AND x.part_number=p.part_number WHERE p.reservation_id=r.id AND x.part_number IS NULL) THEN 'awaiting_completion'
 ELSE 'awaiting_parts' END AS status
 FROM multipart_reservations r;
