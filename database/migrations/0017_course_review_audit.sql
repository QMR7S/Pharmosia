-- Additive course moderation audit. Historical decisions retain NULL; never invent their references.
ALTER TABLE control_decisions ADD COLUMN review_submission_id TEXT REFERENCES course_review_submissions(id) ON DELETE RESTRICT;
CREATE TRIGGER control_course_submission_guard BEFORE INSERT ON control_decisions BEGIN
 SELECT CASE WHEN NEW.target_type='course' AND NEW.action IN ('return','reject') AND NOT EXISTS(
 SELECT 1 FROM courses c JOIN course_review_submissions cr ON cr.course_id=c.id
 WHERE c.id=NEW.target_id AND c.status='review' AND cr.id=NEW.review_submission_id AND cr.id=(SELECT latest.id FROM course_review_submissions latest WHERE latest.course_id=c.id ORDER BY latest.created_at DESC,latest.rowid DESC LIMIT 1)
 ) THEN RAISE(ABORT,'course_review_reference_denied') END;
 SELECT CASE WHEN NOT (NEW.target_type='course' AND NEW.action IN ('return','reject')) AND NEW.review_submission_id IS NOT NULL THEN RAISE(ABORT,'course_review_reference_denied') END;
END;
