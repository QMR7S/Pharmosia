-- Phase 2 (2026-12-03): course publishing. Until now a course could only be returned or rejected after review
-- ("publishing is deliberately impossible") because there was no way to deliver video. Lessons now carry an
-- unlisted YouTube video and files (0029), so an owner/admin (with MFA, never the course's own instructor) can
-- approve a reviewed course that has real content, against its latest review submission. Every other rule is unchanged.
DROP TRIGGER IF EXISTS control_decision_guard;
CREATE TRIGGER control_decision_guard BEFORE INSERT ON control_decisions BEGIN
 SELECT CASE WHEN NOT EXISTS (
   SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash
   JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id
   WHERE m.id=NEW.mfa_id AND u.id=NEW.actor_id AND u.status='active'
   AND ur.role_code IN ('owner','admin') AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
   AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()
 ) THEN RAISE(ABORT,'control_actor_denied') END;
 SELECT CASE WHEN NEW.target_type='instructor' AND (
   NEW.actor_id=NEW.target_id OR NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.target_id AND status='active')
   OR EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code IN ('owner','admin','support'))
 ) THEN RAISE(ABORT,'control_target_denied') END;
 SELECT CASE WHEN NEW.target_type='instructor' AND NOT (
   (NEW.action IN ('approve','reject') AND NEW.previous_status='pending'
     AND NEW.next_status=CASE NEW.action WHEN 'approve' THEN 'approved' ELSE 'rejected' END
     AND EXISTS(SELECT 1 FROM instructor_applications WHERE user_id=NEW.target_id AND status='pending')
     AND NOT EXISTS(SELECT 1 FROM instructor_profiles WHERE user_id=NEW.target_id AND verification_status IN ('approved','suspended'))
     AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code='instructor'))
   OR (NEW.action='suspend' AND NEW.previous_status='approved' AND NEW.next_status='suspended'
     AND EXISTS(SELECT 1 FROM instructor_profiles WHERE user_id=NEW.target_id AND verification_status='approved')
     AND EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code='instructor'))
   OR (NEW.action='reactivate' AND NEW.previous_status='suspended' AND NEW.next_status='approved'
     AND EXISTS(SELECT 1 FROM instructor_profiles WHERE user_id=NEW.target_id AND verification_status='suspended')
     AND EXISTS(SELECT 1 FROM instructor_applications WHERE user_id=NEW.target_id AND status='approved')
     AND NOT EXISTS(SELECT 1 FROM user_roles WHERE user_id=NEW.target_id AND role_code='instructor'))
 ) THEN RAISE(ABORT,'control_transition_denied') END;
 -- Course owners cannot moderate themselves. Publishing (Phase 2): a reviewed course with real content
 -- (a lesson video or a lesson file) can be approved and published by an owner/admin with MFA.
 SELECT CASE WHEN NEW.target_type='course' AND NOT (
   EXISTS(SELECT 1 FROM courses c JOIN academies a ON a.id=c.academy_id
     WHERE c.id=NEW.target_id AND c.status=NEW.previous_status AND a.owner_id<>NEW.actor_id)
   AND ((NEW.previous_status='review' AND ((NEW.action='return' AND NEW.next_status='draft')
     OR (NEW.action='reject' AND NEW.next_status='rejected')
     OR (NEW.action='approve' AND NEW.next_status='published'
       AND (EXISTS(SELECT 1 FROM lessons l JOIN lesson_media m ON m.lesson_id=l.id WHERE l.course_id=NEW.target_id AND m.youtube_id IS NOT NULL)
         OR EXISTS(SELECT 1 FROM lessons l JOIN lesson_files f ON f.lesson_id=l.id WHERE l.course_id=NEW.target_id)))))
     OR (NEW.previous_status='published' AND NEW.action='archive' AND NEW.next_status='archived'))
 ) THEN RAISE(ABORT,'control_transition_denied') END;
END;
DROP TRIGGER IF EXISTS control_course_submission_guard;
CREATE TRIGGER control_course_submission_guard BEFORE INSERT ON control_decisions BEGIN
 SELECT CASE WHEN NEW.target_type='course' AND NEW.action IN ('return','reject','approve') AND NOT EXISTS(
 SELECT 1 FROM courses c JOIN course_review_submissions cr ON cr.course_id=c.id
 WHERE c.id=NEW.target_id AND c.status='review' AND cr.id=NEW.review_submission_id AND cr.id=(SELECT latest.id FROM course_review_submissions latest WHERE latest.course_id=c.id ORDER BY latest.created_at DESC,latest.rowid DESC LIMIT 1)
 ) THEN RAISE(ABORT,'course_review_reference_denied') END;
 SELECT CASE WHEN NOT (NEW.target_type='course' AND NEW.action IN ('return','reject','approve')) AND NEW.review_submission_id IS NOT NULL THEN RAISE(ABORT,'course_review_reference_denied') END;
END;
