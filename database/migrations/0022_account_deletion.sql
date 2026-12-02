-- I5: account deletion with a grace period. Additive only.
-- A request is scheduled 14 days ahead; the user can cancel by signing in. When it completes the account is
-- closed and anonymised, sign-in identities are removed and personal records deleted; anonymous learning
-- statistics (answers, watch slices) stay without a name attached.
CREATE TABLE IF NOT EXISTS account_deletions (
 id TEXT PRIMARY KEY NOT NULL,
 user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 requested_at INTEGER NOT NULL DEFAULT (unixepoch()),
 scheduled_for INTEGER NOT NULL,
 cancelled_at INTEGER,
 completed_at INTEGER,
 completed_by TEXT CHECK(completed_by IS NULL OR completed_by IN ('schedule','owner')),
 CHECK(scheduled_for>requested_at),
 CHECK(cancelled_at IS NULL OR completed_at IS NULL),
 CHECK((completed_at IS NULL)=(completed_by IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_account_deletions_pending ON account_deletions(user_id) WHERE cancelled_at IS NULL AND completed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_account_deletions_due ON account_deletions(scheduled_for) WHERE cancelled_at IS NULL AND completed_at IS NULL;
