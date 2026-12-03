-- Phase 2, batch 6 (2026-12-03): errors that happen in people's browsers/apps reach us (message, page, app version),
-- without names, ids, cookies or typed text. Kept 30 days; the owners get a daily summary through the bot.
CREATE TABLE IF NOT EXISTS client_errors (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 at INTEGER NOT NULL DEFAULT (unixepoch()),
 page TEXT CHECK(page IS NULL OR length(page) <= 60),
 message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 300),
 source TEXT CHECK(source IS NULL OR length(source) <= 120),
 app TEXT CHECK(app IS NULL OR length(app) <= 40),
 device TEXT CHECK(device IS NULL OR length(device) <= 80)
);
CREATE INDEX IF NOT EXISTS idx_client_errors_at ON client_errors(at);
