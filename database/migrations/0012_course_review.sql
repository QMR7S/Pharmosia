-- Preliminary metadata review; declaration is not legal verification or publication approval.
CREATE TABLE course_review_submissions (
 id TEXT PRIMARY KEY NOT NULL,
 course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE RESTRICT,
 instructor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 policy_version TEXT NOT NULL CHECK(policy_version='rights-v1'),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_course_review_submissions ON course_review_submissions(course_id,created_at,id);
CREATE TRIGGER course_review_submission_guard BEFORE INSERT ON course_review_submissions BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM courses c JOIN academies a ON a.id=c.academy_id
 JOIN users u ON u.id=a.owner_id JOIN instructor_profiles ip ON ip.user_id=u.id
 JOIN user_roles ur ON ur.user_id=u.id AND ur.role_code='instructor'
 WHERE c.id=NEW.course_id AND c.status='draft' AND length(trim(c.description))>0
 AND a.owner_id=NEW.instructor_id AND a.status IN ('draft','active')
 AND u.status='active' AND ip.verification_status='approved'
 AND EXISTS(SELECT 1 FROM lessons l WHERE l.course_id=c.id)
 ) THEN RAISE(ABORT,'course_submission_denied') END;
END;
CREATE TRIGGER course_review_submission_apply AFTER INSERT ON course_review_submissions BEGIN
 UPDATE courses SET status='review' WHERE id=NEW.course_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id)
 VALUES(NEW.id,NEW.instructor_id,'course_metadata_submitted','course',NEW.course_id);
END;
CREATE TRIGGER course_review_submission_no_update BEFORE UPDATE ON course_review_submissions BEGIN SELECT RAISE(ABORT,'course_submission_immutable'); END;
CREATE TRIGGER course_review_submission_no_delete BEFORE DELETE ON course_review_submissions BEGIN SELECT RAISE(ABORT,'course_submission_immutable'); END;
