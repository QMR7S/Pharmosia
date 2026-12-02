# Interface tests (`/app`, preview mode)

Playwright tests that load `public/app` from disk under the real headers in `public/_headers`
(so the Content-Security-Policy is exercised too). There is no backend: `/api/*` returns 404 and the
app runs in preview mode with synthetic test records in an isolated browser profile.

    python3 -m pip install playwright==1.63.0 && python3 -m playwright install chromium
    python3 tests/ui/run_all.py                 # everything
    python3 tests/ui/run_all.py test_owner      # one module

Set `CHROME_PATH` to use an installed Chrome instead of the downloaded Chromium.

| Module | Covers |
|---|---|
| `test_navigation` | every menu page for student / instructor / owner, Arabic mobile + English dark desktop: renders, no script/CSP errors, no horizontal overflow, skip link |
| `test_assistant` | quiz and plan replies, history pin/delete/reopen, voice panel, opening from a lecture |
| `test_account` | profile completeness, playback defaults, reduced motion, clearing chats, JSON export, typed delete |
| `test_live_account` | **live mode**: the app against the real `account` + `learn` Worker modules on SQLite (`tests/live/server.mjs`, needs Node 22+): profile, preferences and read state saved to the database, restored on a fresh device, isolated per account |
| `test_live_lecture` | **live mode** lecture page: no answers before answering, server scoring and statistics, short-answer self-check, notes, Q&A, chapters, resume point, fresh-device restore, unenrolled student |
| `test_live_studio` | **live mode** Studio: questions (validation, order, delete), chapters, tools, reply/hide — and the student's lecture page reflecting it; mobile overflow check |
| `test_live_engage` | **live mode** request → accept → issue code → one-tap activation → grant; notifications; insights + reminders; questions overview; course report |
| `test_live_owner` | **live mode** owner via real Control + MFA: settings (versioned, logged with the MFA id), announcement targeting + important pop-up, university suggest → add, course report → reply; banner, assistant limit and instructor view |
| `test_live_rights` | **live mode** server export (no secrets), scheduled deletion banner + undo (also on a fresh device), instructor guard, owner running a due deletion |
| `test_owner` | attention list, activity chart, user suspension, announcements, platform controls, university requests, audit trail, and their effect on students and sign-up |
