-- SOURCE ONLY. Apply after stream-multipart-journal.sql, only by explicit reviewed activation.
-- An integrity result is not a scanner result. Neither creates an asset or publishes media.
CREATE VIEW multipart_scan_eligible AS
 SELECT j.id AS job_id,j.reservation_id,j.bytes,j.sha256,j.etag,q.object_key
 FROM multipart_integrity_jobs j JOIN multipart_integrity_results i ON i.job_id=j.id AND i.outcome='verified'
 JOIN multipart_quarantined_objects q ON q.reservation_id=j.reservation_id AND q.bytes=j.bytes AND q.sha256=j.sha256 AND q.etag=j.etag;
CREATE TABLE multipart_scan_claims (
 job_id TEXT PRIMARY KEY NOT NULL REFERENCES multipart_integrity_jobs(id) ON DELETE RESTRICT,
 scanner_version TEXT NOT NULL CHECK(scanner_version='pharmosia-large-scanner-v1'),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER multipart_scan_claim_guard BEFORE INSERT ON multipart_scan_claims BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR NOT EXISTS(SELECT 1 FROM multipart_scan_eligible e WHERE e.job_id=NEW.job_id)
 OR EXISTS(SELECT 1 FROM multipart_scan_claims c LEFT JOIN multipart_scan_results r ON r.job_id=c.job_id WHERE r.job_id IS NULL)
 THEN RAISE(ABORT,'multipart_scan_claim_denied') END;
END;
CREATE TABLE multipart_scan_results (
 job_id TEXT PRIMARY KEY NOT NULL REFERENCES multipart_scan_claims(job_id) ON DELETE RESTRICT,
 outcome TEXT NOT NULL CHECK(outcome IN ('verified','unverified')),
 created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TRIGGER multipart_scan_result_guard BEFORE INSERT ON multipart_scan_results BEGIN
 SELECT CASE WHEN NEW.created_at<>unixepoch() OR (NEW.outcome='verified' AND NOT EXISTS(SELECT 1 FROM multipart_scan_eligible e WHERE e.job_id=NEW.job_id))
 THEN RAISE(ABORT,'multipart_scan_result_denied') END;
END;
CREATE TRIGGER multipart_scan_claim_no_update BEFORE UPDATE ON multipart_scan_claims BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_scan_claim_no_delete BEFORE DELETE ON multipart_scan_claims BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_scan_result_no_update BEFORE UPDATE ON multipart_scan_results BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
CREATE TRIGGER multipart_scan_result_no_delete BEFORE DELETE ON multipart_scan_results BEGIN SELECT RAISE(ABORT,'multipart_audit_immutable'); END;
-- Read-only operations view; a stalled claim blocks all subsequent scanning. No lease takeover.
CREATE VIEW multipart_scan_watchdog AS
 SELECT j.id AS job_id,j.reservation_id,j.created_at AS queued_at,c.created_at AS claimed_at,
 CASE WHEN c.job_id IS NOT NULL AND r.job_id IS NULL AND c.created_at<=unixepoch()-1080 THEN 'stalled_reconciliation_required'
 WHEN c.job_id IS NOT NULL AND r.job_id IS NULL THEN 'running_unconfirmed'
 WHEN e.job_id IS NULL THEN 'blocked_frozen_or_changed'
 WHEN r.outcome='verified' THEN 'scan_verified_release_required'
 WHEN r.outcome='unverified' THEN 'scan_unverified_reconciliation_required'
 ELSE 'queued' END AS status
 FROM multipart_integrity_jobs j JOIN multipart_integrity_results i ON i.job_id=j.id AND i.outcome='verified'
 LEFT JOIN multipart_scan_eligible e ON e.job_id=j.id
 LEFT JOIN multipart_scan_claims c ON c.job_id=j.id LEFT JOIN multipart_scan_results r ON r.job_id=j.id;

-- Safe account/owner status projection; never contains digests, private keys or verdict payloads.
CREATE VIEW multipart_scan_journal_status AS
 SELECT b.reservation_id,b.lesson_id,b.owner_id,b.bytes,b.expires_at,b.expected_parts,b.received_parts,
 CASE WHEN b.status<>'integrity_verified_scan_required' THEN b.status
 WHEN w.status='queued' THEN 'scan_queued'
 WHEN w.status='running_unconfirmed' THEN 'scan_check_unconfirmed'
 WHEN w.status='stalled_reconciliation_required' THEN 'scan_stalled_reconciliation_required'
 WHEN w.status='scan_verified_release_required' THEN w.status
 WHEN w.status='scan_unverified_reconciliation_required' THEN w.status
 ELSE 'scan_reconciliation_required' END AS status
 FROM multipart_journal_status b LEFT JOIN multipart_scan_watchdog w ON w.reservation_id=b.reservation_id;
