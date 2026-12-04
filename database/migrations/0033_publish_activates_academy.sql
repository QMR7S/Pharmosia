-- A course approved and published by the owner/admin must be visible to students. The catalogue only lists courses
-- whose academy is active, and a new teacher's academy starts as a draft, so the first approved course stayed hidden.
-- Approving a course now also activates its academy if it is still a draft (never a suspended or archived one).
CREATE TRIGGER IF NOT EXISTS control_course_publish_activates_academy AFTER INSERT ON control_decisions
WHEN NEW.target_type='course' AND NEW.action='approve' AND NEW.next_status='published'
BEGIN
 UPDATE academies SET status='active' WHERE status='draft' AND id=(SELECT academy_id FROM courses WHERE id=NEW.target_id);
END;
-- Courses already approved before this fix.
UPDATE academies SET status='active' WHERE status='draft' AND id IN (SELECT academy_id FROM courses WHERE status='published');
