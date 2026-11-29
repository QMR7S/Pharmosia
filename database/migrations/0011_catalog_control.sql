-- Additive, owner-only catalog and entitlement decisions. No real grant created.
CREATE TABLE catalog_decisions (
 id TEXT PRIMARY KEY NOT NULL,
 actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 mfa_id TEXT NOT NULL,
 target_id TEXT NOT NULL,
 action TEXT NOT NULL CHECK(action IN ('discipline_create','discipline_rename','entitlement_revoke')),
 slug TEXT,
 name_ar TEXT,
 name_en TEXT,
 reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 500),
 previous_ar TEXT,
 previous_en TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_catalog_decisions_created ON catalog_decisions(created_at,id);
CREATE TRIGGER catalog_decision_guard BEFORE INSERT ON catalog_decisions BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM admin_mfa_sessions m JOIN sessions s ON s.token_hash=m.session_hash
 JOIN users u ON u.id=s.user_id JOIN user_roles ur ON ur.user_id=u.id
 WHERE m.id=NEW.mfa_id AND u.id=NEW.actor_id AND u.status='active' AND ur.role_code='owner'
 AND s.revoked_at IS NULL AND s.expires_at>unixepoch()
 AND m.revoked_at IS NULL AND m.verified_at<=unixepoch() AND m.expires_at>unixepoch()
 ) THEN RAISE(ABORT,'catalog_actor_denied') END;
 SELECT CASE WHEN NEW.action IN ('discipline_create','discipline_rename') AND (
 NEW.slug IS NULL OR length(NEW.slug) NOT BETWEEN 2 AND 64 OR NEW.slug GLOB '*[^a-z0-9-]*'
 OR NEW.slug GLOB '-*' OR NEW.slug GLOB '*-' OR NEW.slug GLOB '*--*'
 OR NEW.name_ar IS NULL OR length(trim(NEW.name_ar)) NOT BETWEEN 2 AND 100
 OR NEW.name_en IS NULL OR length(trim(NEW.name_en)) NOT BETWEEN 2 AND 100
 OR EXISTS(SELECT 1 FROM disciplines WHERE id<>NEW.target_id AND (slug=NEW.slug OR name_ar=NEW.name_ar COLLATE NOCASE OR name_en=NEW.name_en COLLATE NOCASE))
 ) THEN RAISE(ABORT,'catalog_transition_denied') END;
 SELECT CASE WHEN NEW.action='discipline_create' AND (
 EXISTS(SELECT 1 FROM disciplines WHERE id=NEW.target_id) OR (SELECT count(*) FROM disciplines)>=200
 OR NEW.previous_ar IS NOT NULL OR NEW.previous_en IS NOT NULL
 ) THEN RAISE(ABORT,'catalog_transition_denied') END;
 SELECT CASE WHEN NEW.action='discipline_rename' AND NOT EXISTS(
 SELECT 1 FROM disciplines WHERE id=NEW.target_id AND slug=NEW.slug AND name_ar=NEW.previous_ar AND name_en=NEW.previous_en
 AND (name_ar<>NEW.name_ar OR name_en<>NEW.name_en)
 ) THEN RAISE(ABORT,'catalog_transition_denied') END;
 SELECT CASE WHEN NEW.action='entitlement_revoke' AND NOT EXISTS(
 SELECT 1 FROM enrollment_grants WHERE id=NEW.target_id AND source IN ('manual','free') AND revoked_at IS NULL AND (ends_at IS NULL OR ends_at>unixepoch())
 ) THEN RAISE(ABORT,'catalog_transition_denied') END;
END;
CREATE TRIGGER catalog_decision_apply AFTER INSERT ON catalog_decisions BEGIN
 INSERT INTO disciplines(id,slug,name_ar,name_en) SELECT NEW.target_id,NEW.slug,NEW.name_ar,NEW.name_en WHERE NEW.action='discipline_create';
 UPDATE disciplines SET name_ar=NEW.name_ar,name_en=NEW.name_en WHERE NEW.action='discipline_rename' AND id=NEW.target_id;
 UPDATE enrollment_grants SET revoked_at=unixepoch() WHERE NEW.action='entitlement_revoke' AND id=NEW.target_id;
 INSERT INTO audit_events(id,actor_id,action,target_type,target_id) VALUES(NEW.id,NEW.actor_id,NEW.action,CASE NEW.action WHEN 'entitlement_revoke' THEN 'enrollment_grant' ELSE 'discipline' END,NEW.target_id);
END;
CREATE TRIGGER catalog_audit_no_update BEFORE UPDATE ON catalog_decisions BEGIN SELECT RAISE(ABORT,'catalog_audit_immutable'); END;
CREATE TRIGGER catalog_audit_no_delete BEFORE DELETE ON catalog_decisions BEGIN SELECT RAISE(ABORT,'catalog_audit_immutable'); END;
