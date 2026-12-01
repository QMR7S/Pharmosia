-- V0.6.4: application metadata and immutable revision/decision trail.
-- Preserve original application rows, account identities and existing approval semantics.
CREATE TABLE instructor_application_state (
 user_id TEXT PRIMARY KEY NOT NULL REFERENCES instructor_applications(user_id) ON DELETE RESTRICT,
 reference TEXT NOT NULL UNIQUE CHECK(length(reference)=24 AND substr(reference,1,4)='PHM-'),
 revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>=1),
 action_required TEXT NOT NULL DEFAULT 'none' CHECK(action_required IN ('none','info','reapply')),
 public_message TEXT CHECK(public_message IS NULL OR length(trim(public_message)) BETWEEN 3 AND 500),
 updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);
INSERT INTO instructor_application_state(user_id,reference) SELECT user_id,'PHM-'||upper(hex(randomblob(10))) FROM instructor_applications;
CREATE TRIGGER application_state_create AFTER INSERT ON instructor_applications BEGIN
 INSERT INTO instructor_application_state(user_id,reference) VALUES (NEW.user_id,'PHM-'||upper(hex(randomblob(10))));
END;
CREATE TRIGGER application_reference_immutable BEFORE UPDATE OF user_id,reference ON instructor_application_state
WHEN NEW.user_id<>OLD.user_id OR NEW.reference<>OLD.reference BEGIN SELECT RAISE(ABORT,'application_reference_immutable'); END;
CREATE TABLE instructor_application_revisions (
 user_id TEXT NOT NULL REFERENCES instructor_applications(user_id) ON DELETE RESTRICT,
 revision INTEGER NOT NULL CHECK(revision>=1),
 specialization TEXT NOT NULL,
 institution TEXT NOT NULL,
 bio TEXT NOT NULL,
 status TEXT NOT NULL,
 submitted_at TEXT NOT NULL,
 reviewed_by TEXT REFERENCES users(id) ON DELETE RESTRICT,
 reviewed_at TEXT,
 public_message TEXT,
 archived_at INTEGER NOT NULL DEFAULT (unixepoch()),
 PRIMARY KEY(user_id,revision)
);
CREATE TABLE instructor_application_events (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES instructor_applications(user_id) ON DELETE RESTRICT,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 action TEXT NOT NULL CHECK(action IN ('request_info','allow_reapply','submit_revision')),
 expected_revision INTEGER NOT NULL CHECK(expected_revision>=1),
 session_hash TEXT NOT NULL,
 mfa_id TEXT,
 reason TEXT,
 public_message TEXT,
 specialization TEXT,
 institution TEXT,
 bio TEXT,
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 CHECK(
  (action IN ('request_info','allow_reapply') AND mfa_id IS NOT NULL AND reason IS NOT NULL AND length(trim(reason)) BETWEEN 3 AND 500 AND public_message IS NOT NULL AND length(trim(public_message)) BETWEEN 3 AND 500 AND specialization IS NULL AND institution IS NULL AND bio IS NULL)
  OR (action='submit_revision' AND mfa_id IS NULL AND reason IS NULL AND public_message IS NULL AND specialization IS NOT NULL AND length(trim(specialization)) BETWEEN 2 AND 150 AND institution IS NOT NULL AND length(trim(institution)) BETWEEN 2 AND 150 AND bio IS NOT NULL AND length(trim(bio)) BETWEEN 10 AND 2000)
 )
);
CREATE INDEX idx_application_events_user ON instructor_application_events(user_id,created_at,id);
ALTER TABLE control_decisions ADD COLUMN application_revision INTEGER CHECK(application_revision IS NULL OR application_revision>=1);
ALTER TABLE control_decisions ADD COLUMN applicant_message TEXT CHECK(applicant_message IS NULL OR length(trim(applicant_message)) BETWEEN 3 AND 500);
CREATE TRIGGER application_decision_revision_guard BEFORE INSERT ON control_decisions
WHEN NEW.target_type='instructor' AND NEW.action IN ('approve','reject') BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM instructor_application_state WHERE user_id=NEW.target_id AND revision=NEW.application_revision AND action_required='none') THEN RAISE(ABORT,'application_workflow_denied') END;
END;
CREATE TRIGGER application_decision_feedback AFTER INSERT ON control_decisions
WHEN NEW.target_type='instructor' AND NEW.action IN ('approve','reject') BEGIN
 UPDATE instructor_application_state SET action_required='none',public_message=NEW.applicant_message,updated_at=unixepoch() WHERE user_id=NEW.target_id;
END;
CREATE TRIGGER application_event_guard BEFORE INSERT ON instructor_application_events BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM instructor_application_state m JOIN instructor_applications a ON a.user_id=m.user_id JOIN users u ON u.id=a.user_id WHERE m.user_id=NEW.user_id AND m.revision=NEW.expected_revision AND u.status='active'
 AND NOT EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=u.id AND r.role_code IN ('owner','admin','support','instructor'))
 AND NOT EXISTS(SELECT 1 FROM instructor_profiles p WHERE p.user_id=u.id AND p.verification_status IN ('approved','suspended'))
 AND ((NEW.action='request_info' AND a.status='pending' AND m.action_required='none') OR (NEW.action='allow_reapply' AND a.status='rejected' AND m.action_required='none') OR (NEW.action='submit_revision' AND ((a.status='pending' AND m.action_required='info') OR (a.status='rejected' AND m.action_required='reapply'))))
 ) THEN RAISE(ABORT,'application_workflow_denied') END;
 SELECT CASE WHEN NEW.action IN ('request_info','allow_reapply') AND (NEW.actor_id=NEW.user_id OR NOT EXISTS(
 SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id
 WHERE m.id=NEW.mfa_id AND m.session_hash=NEW.session_hash AND u.id=NEW.actor_id AND u.status='active' AND r.role_code IN ('owner','admin') AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()
 )) THEN RAISE(ABORT,'application_workflow_denied') END;
 SELECT CASE WHEN NEW.action='submit_revision' AND (NEW.actor_id<>NEW.user_id OR NOT EXISTS(
 SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id JOIN user_roles r ON r.user_id=u.id
 WHERE s.token_hash=NEW.session_hash AND s.user_id=NEW.user_id AND u.status='active' AND r.role_code='student' AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
 )) THEN RAISE(ABORT,'application_workflow_denied') END;
END;
CREATE TRIGGER application_event_apply AFTER INSERT ON instructor_application_events BEGIN
 INSERT INTO instructor_application_revisions(user_id,revision,specialization,institution,bio,status,submitted_at,reviewed_by,reviewed_at,public_message)
 SELECT a.user_id,m.revision,a.specialization,a.institution,a.bio,a.status,a.submitted_at,a.reviewed_by,a.reviewed_at,m.public_message FROM instructor_applications a JOIN instructor_application_state m ON m.user_id=a.user_id WHERE a.user_id=NEW.user_id AND NEW.action='submit_revision';
 UPDATE instructor_applications SET specialization=NEW.specialization,institution=NEW.institution,bio=NEW.bio,status='pending',submitted_at=CURRENT_TIMESTAMP,reviewed_by=NULL,reviewed_at=NULL
 WHERE user_id=NEW.user_id AND NEW.action='submit_revision';
 UPDATE instructor_application_state SET revision=revision+CASE WHEN NEW.action='submit_revision' THEN 1 ELSE 0 END,
 action_required=CASE NEW.action WHEN 'request_info' THEN 'info' WHEN 'allow_reapply' THEN 'reapply' ELSE 'none' END,
 public_message=NEW.public_message,updated_at=unixepoch() WHERE user_id=NEW.user_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,'application_'||NEW.action,'instructor_application',NEW.user_id);
END;
CREATE TRIGGER application_event_no_update BEFORE UPDATE ON instructor_application_events BEGIN SELECT RAISE(ABORT,'application_audit_immutable'); END;
CREATE TRIGGER application_event_no_delete BEFORE DELETE ON instructor_application_events BEGIN SELECT RAISE(ABORT,'application_audit_immutable'); END;
CREATE TRIGGER application_revision_no_update BEFORE UPDATE ON instructor_application_revisions BEGIN SELECT RAISE(ABORT,'application_audit_immutable'); END;
CREATE TRIGGER application_revision_no_delete BEFORE DELETE ON instructor_application_revisions BEGIN SELECT RAISE(ABORT,'application_audit_immutable'); END;
