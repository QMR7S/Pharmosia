-- Isolated CMS identity state. Existing sessions cannot authenticate across a credential change.
ALTER TABLE owner_auth_sessions ADD COLUMN credential_epoch TEXT;
ALTER TABLE owner_auth_sessions ADD COLUMN password_version TEXT;
ALTER TABLE owner_auth_recovery ADD COLUMN recovery_event TEXT;

CREATE TABLE owner_auth_credentials (
  id INTEGER PRIMARY KEY CHECK(id=1),
  epoch TEXT NOT NULL UNIQUE,
  sealed_totp TEXT,
  last_accepted_step INTEGER NOT NULL
);
INSERT INTO owner_auth_credentials VALUES (1, 'initial', NULL, -1);
