# Integration plan — connecting the Stage 5–10 interface to the server

Status: proposed 2026-12-02. Branch `Cloud-Farmosia`. Production is untouched until the owner approves each
deployment step. `main` stays as it is.

## Why integrate before migrating
In live mode the interface reads and writes the server directly (`js/api.js`, `live*.js`). The preview's
`localStorage` contains only synthetic sample records, so nothing needs to be copied out of browsers.
The "migration" is therefore: (1) D1 migrations for the new tables, (2) Worker endpoints,
(3) live adapters in the interface, (4) tests, then (5) Preview → (6) Production deployment.

## Baseline (verified today)
- Server: 73/73 Node tests pass (`node --test tests/*.test.mjs`), all files pass `node --check`.
- Fixed: `src/preview-control-assets.mjs` was out of sync with `public/_headers` since Stage 5
  (YouTube frames, then microphone). The CI check would have failed; it now passes.
- New: `tests/ui/` (Playwright, real CSP) and `.github/workflows/cloud-farmosia.yml` run on every push.
- Fixed: the skip link (`#view`) routed keyboard users to an empty page.

## Gap matrix
| Feature (stage) | Server today | Needed |
|---|---|---|
| Google sign-in, session, MFA, roles | ✅ `/api/auth/*`, `/api/admin-mfa/*` | email/password screens are shown in live mode but the server is Google-only → hide them in live mode |
| Catalogue, course, favourites, progress | ✅ `/api/learn/*` | resume position + 20-slice watch map (extend progress) |
| Preferences | ✅ `/api/learn/preferences` (unused by `/app`) | wire Stage 9 prefs to it; add the new fields |
| Profile (field, university, year, college, phone, photo) | ❌ kept in `localStorage profile.*` | `user_profiles` table + `/api/account/profile` |
| Studio courses/sections/lessons, review | ✅ `/api/studio/*` | lesson questions, chapters, tools, cover image (R2), external links |
| Lecture questions + answers (5–6) | ❌ | `lesson_questions`, `lesson_answers` + stats endpoint |
| Lecture Q&A / comments (6) | ❌ | `lesson_threads`, `lesson_replies` with instructor moderation |
| Notes (5) | ❌ | `lesson_notes` |
| Instructor insights, nudges (7) | ❌ | read endpoints over answers/watch; nudges as notifications |
| Activation codes, licences, renewals | ✅ `/api/codes/*`, Control | — |
| Subscription requests (student → instructor) | ❌ | `subscription_requests` workflow ending in the existing code issue |
| Course reports | ❌ (ratings exist) | `course_reports` + Control queue |
| AI assistant (8) | ❌ | Worker endpoint, per-user daily limit, conversation store. **Model provider = owner decision (cost).** |
| Data export / delete account (9) | ❌ | `/api/account/export`, deletion request with grace period |
| Telegram link | ✅ `/api/connect/*` (unused by `/app`) | wire the account page to it |
| Users, suspension (10) | ✅ `/api/control/users`, `/api/control/manage` | wire the Users page |
| Owner audit (10) | ✅ `/api/control/audit`, `system-audit`, `management-audit` | wire the Activity log |
| Announcements, platform settings, university requests (10) | ❌ (`/app` already calls `/api/universities/requests`, which does not exist) | `announcements`, `platform_settings`, `university_requests` |
| Notifications read state | partial (`live-notes.js` derives from state) | `notification_reads` keyed by id, not list index |

## Progress
- **I1 — done (2026-12-02).** Migration `0018_account_profile.sql` (`user_profiles`, `user_preferences`,
  `notification_reads`); `src/account.mjs` routed at `/api/account/{profile,prefs,notifications}` — own
  account only, same-origin + rate limit on writes, whitelisted preference keys, validated profile fields.
  `/app` loads profile/prefs/read state at sign-in and sends changes back (`js/api.js`); profile study
  details are no longer kept only in `localStorage`. The photo stays on the device until R2 (I2).
  Sign-in in live mode was already Google-only; unused email/password endpoint constants removed.
  Telegram linking (`src/connect-link.mjs`) is an unrouted candidate that needs a bot token — deferred, owner decision.
  Tests: `tests/account.test.mjs` (Node, SQLite) and `tests/ui/test_live_account.py` (browser against the real
  modules via `tests/live/server.mjs`), including a fresh-device restore and account isolation.

- **I2a — server done (2026-12-02).** Migration `0019_lecture_layer.sql` (`lesson_questions`, `lesson_answers`,
  `lesson_threads`, `lesson_replies`, `lesson_notes`, `lesson_watch`, `lesson_chapters`, `course_tools`);
  `src/lecture.mjs` at `/api/lecture/*`. Students act only on lessons they can open (published course and a
  preview lesson or an active grant); posting Q&A needs an active grant. Correct answers, explanations and
  statistics are returned only after the student answers. Authoring (questions, chapters, tools), replies and
  moderation need the licensed course owner; questions and chapters are editable on draft **and** published
  courses (decision: instructors add questions after publishing) and every authoring/moderation write is audited.
  Course tools (quiz/notes/Q&A off) are enforced on the server. Tests: `tests/lecture.test.mjs`.
- **I2b — done (2026-12-02).** `/app` lecture page in live mode (`js/live-lecture.js`): questions without answers
  until answered, server scoring and class statistics, short-answer self-check, notes, own Q&A threads with the
  instructor's replies, chapters, course tools and the resume point/watch map (every 10 s and on pause). A
  server lesson never falls back to the preview's sample question bank. Test: `tests/ui/test_live_lecture.py`
  (incl. a fresh device and an unenrolled student).
- **I2c — done (2026-12-02).** Live Studio course editor (`js/live-authoring.js`): lesson tools per course
  (questions / notes / Q&A / files / download, allowed question types), and an inline panel per lesson with
  Questions (add, edit, reorder, delete, correct answers, explanation), Chapters (mm:ss) and Discussion
  (reply, hide). New owner read `GET /api/lecture/course` (tools + per-lesson counts incl. unanswered questions).
  `tests/live/server.mjs` now runs studio + codes too, with test sessions stored hashed like real sign-in and a
  licence created through the real code/redemption triggers. Test: `tests/ui/test_live_studio.py` (instructor
  edits → database → what the student sees). Media upload (cover, photo, files) stays for the R2 step.

- **I3a — server done (2026-12-02).** Migration `0020_engagement.sql` (`user_notifications`,
  `subscription_requests`, `course_reports`); `src/engage.mjs` at `/api/engage/*`:
  in-app inbox; instructor insights per course (students: watched ≥80 %, answers, correct, last activity;
  lessons: viewers, average completion, correct rate; five hardest questions); nudges to enrolled students
  only, once a day per course; subscription requests sent → accepted (with the instructor's payment note,
  payment stays off-platform) / declined (reason required) / cancelled → **issued** when the instructor links a
  course code from `/api/codes/issue` that is bound to that student and course → **activated** by the student
  with one tap, through the same `code_redemptions` triggers as a typed code (session-bound; no plaintext code
  is stored or sent); course reports (one open report per student and course). Test: `tests/engage.test.mjs`.
  Owner handling of reports comes with I4 (Control, MFA).
- **I3b — done (2026-12-02).** `/app` live mode (`js/live-engage.js`): on a server course the student sends a
  tracked request (the pasted-code path stays as an alternative), sees the instructor's payment note, and
  activates with one tap; course reports go to `/api/engage/report`; the server inbox (requests, reminders)
  joins the notifications. Instructor: Subscription requests (accept with instructions, decline with a reason,
  "payment confirmed — issue code" for 1 / 3 / 4 / 12 months → `/api/codes/issue` + link), Learning insights
  (students, lectures, hardest questions, select those behind → reminder) and a Student questions overview that
  links into the Studio lesson panels — the preview's local discussion/insights are no longer shown in live mode.
  Inbox refresh every 60 s while visible, re-rendering only on change. Test: `tests/ui/test_live_engage.py`.

- **I4a — server done (2026-12-02).** Migration `0021_platform_controls.sql` (`platform_settings` singleton with a
  version, `platform_setting_changes` with the MFA id, `announcements`, `universities`, `university_requests`).
  `src/platform.mjs`: `platformAdmin` inside `control()` — so every owner call has passed the session + admin-MFA
  check — at `/api/control/platform{,/settings,/announce,/withdraw,/universities,/university,/reports,/report}`;
  settings use optimistic versioning (409 on a stale version); announcements target students/instructors and a
  field; university suggestions add to the list or are declined with a note; course reports are resolved with a
  reply that reaches the reporter. `platformPublic` at `/api/platform/{state,university-request}` for signed-in
  users. Owner switches are enforced on the server: new Google accounts (in addition to `REGISTRATION_ENABLED`)
  and new instructor applications. Users/suspension and the decision log already exist in Control
  (`/api/control/users`, `/api/control/manage`, `/api/control/audit`). Test: `tests/platform.test.mjs`.

- **I4b — done (2026-12-02).** Owner (live, `js/live-platform.js` inside `live-owner.js`): Sign-ups & notice,
  Announcements (audience, field, priority, review-then-send, withdraw), Suggested universities (add with Arabic and
  English names / decline with a note), Course reports (reply & close) and a dashboard "needs attention" card —
  all through Control with the verified admin session; lists load lazily per page (Control is rate-limited).
  Students/instructors (`js/live-engage.js`): `/api/platform/state` gives the notice banner (closable until the text
  changes), targeted announcements in notifications (+ a one-time pop-up for important ones), owner-added
  universities in every list, and the assistant's daily limit. Account page: university search and, in live mode,
  "University not listed? Suggest it" with the status of the last suggestion. Accessibility: `scroll-padding` keeps
  focused/scrolled-to controls clear of the fixed top bar and bottom dock on phones (found by the tests: the last
  button of a long page could sit under the dock). `tests/live/server.mjs` now runs the real Control with a seeded
  MFA session. Test: `tests/ui/test_live_owner.py`.

- **I5 — done (2026-12-02).** Migration `0022_account_deletion.sql` (`account_deletions`). `GET /api/account/export`
  returns every row the account owns or wrote (profile, roles, sign-in provider, preferences, subscriptions,
  progress, favourites, notes, answers, watching, Q&A, requests, reports, notifications, university suggestions,
  instructor application, academies/courses) as a download — no session/code hashes and no provider subject;
  rate-limited per user. `POST /api/account/delete` (typed confirmation) schedules deletion 14 days ahead; owner/admin
  accounts and instructors with draft/review/published courses are refused; `POST /api/account/delete/cancel` undoes it.
  `finalizeDueDeletions` closes and anonymises due accounts: name replaced, status `closed`, identities removed,
  sessions revoked, roles removed, grants revoked, personal rows deleted (profile, preferences, read state, notes,
  notifications, favourites, progress), open requests cancelled; reports and anonymous statistics stay. It runs from
  the owner's Control page (`/api/control/platform/deletions{,/run}`) and from `scheduled()` on cron
  `23 2 * * *` **only when `ACCOUNT_DELETION_ENABLED=true` and that cron is provisioned (a deployment decision)**.
  `/app`: live export from the server, deletion request with a banner on every page and one-tap undo, owner card for
  due deletions. Tests: `tests/data-rights.test.mjs`, `tests/ui/test_live_rights.py`.

## Stages (each: migration + endpoints + adapter + Node tests + UI tests, CI green, then commit)
- **I1 — Account foundation:** profile table and endpoint, preferences wiring, hide non-Google sign-in in live mode, Telegram link, notification read state by id.
- **I2 — Lecture layer:** questions/answers, Q&A threads, notes, watch map and resume; Studio authoring of questions, chapters and tools.
- **I3 — Instructor insights and subscription requests:** insights reads, nudges, request → code workflow, course reports.
- **I4 — Owner centre:** users and audit wired to existing Control APIs; announcements, platform settings, university requests (owner + MFA only).
- **I5 — Data rights:** export and account deletion request.
- **I6 — AI assistant on the server.** The owner chose free models first (Gemini, Groq, OpenRouter free, Mistral, Workers AI) with room to add others (Grok, OpenAI, Claude, DeepSeek, any OpenAI-compatible API) from Control.
  - I6a (done): `0023_assistant.sql` (`ai_providers`, `ai_usage`, `ai_events`), `src/assistant.mjs`, `src/assistant-knowledge.mjs`. `/api/assistant/state`, `/api/assistant/chat` (SSE stream; fallback to the next model when one fails before streaming; daily limit with refunds on failure; owner exempt). Four wire formats: OpenAI-compatible, Anthropic, Gemini, Workers AI binding. Images to vision models, PDFs to file-capable models (Gemini, Claude), text files inline. Prompt = rules + platform guide + the user's context + the lecture only when the user can open it (outline, chapters, question prompts without answers, instructor Q&A answers, the user's own notes). Owner: `/api/control/ai` list/save/toggle/move/test/delete behind admin MFA; keys as a Worker secret name or sealed with AES-GCM under `AI_KEY_SECRET`, never returned, upstream echoes masked. Prompts and replies are never stored. Export includes `assistant_usage`; account deletion removes it. Tests: `tests/assistant.test.mjs` (local mock upstreams for every format).
  - I6b (done): `js/assistant-live.js` (state, SSE reader, file intake: images resized to 1600px JPEG in the browser, PDFs ≤ 4 MB, text files ≤ 400 KB), `assistant.js` live path (adaptive typing over the stream, stop, retry, clear error messages, local mode label when no model, ∞ for the owner), richer markdown (tables, code, notes, in-app links), quiz cards written by the model, inline attachment tray (camera / gallery / file), paste and drag & drop. Owner page `#ai` (`js/live-ai.js`): presets with free ones first, add/edit (Cloudflare secret name or pasted key), save & test, on/off, order, remove, 24 h and 7-day health. Installed app: `/app/sw.js` (network first, offline shell, never touches `/api/`), `js/pwa.js` (registration, offline/online toasts, standalone class), manifest shortcuts. Test server streams SSE and has a mock OpenAI-compatible model. Test: `tests/ui/test_live_assistant.py`.
  - Deployment needs (I8): optional `AI_KEY_SECRET` (32+ chars) if keys are pasted in Control; provider keys as Worker secrets; optional `"ai": {"binding": "AI"}` for Workers AI.
- **I7 — Live-mode end-to-end tests:** the Worker run locally against SQLite/D1 with synthetic identities; the UI suite rerun in live mode.
  - Done. `tests/worker-routes.test.mjs` drives the real `worker.mjs` router: health and security headers, wrong host rejected, every live GET/POST refused without a session (and with forged or revoked cookies) without leaking data, signed-in student paths, cross-origin POSTs refused, students kept out of Control, the owner reaching Control only with a verified admin session, unknown API paths → 404.
  - `tests/ui/test_live_crawl.py` follows every in-app link for four roles (student with courses, new student, instructor, owner), Arabic/mobile and English/desktop — ~120 page views — and checks console errors, broken values, empty pages, sideways overflow on phones, unnamed controls, images without alt, duplicate ids and the unknown-route fallback.
  - Fixed from the review: theme switch buttons had no accessible name; the collapsed sidebar logo link had no name; the live assistant still showed the old "demo, not connected" notice even with a model connected (now only when no model is connected); English text, lists and tables inside Arabic replies now keep their own direction.
  - Known limits carried to launch: the question bank / practice exams are still device-only demos in live mode (lecture questions are live); video upload/streaming (R2/Stream) and Telegram linking stay off.
  - I8 readiness: `wrangler.jsonc` (production) is assets-only today; `wrangler.auth-preview.jsonc` is the Worker preview with D1 `pharmosia-auth-test`. Preview needs migrations 0018–0023, optional `AI_KEY_SECRET`, provider secrets (e.g. `GEMINI_API_KEY`, `GROQ_API_KEY`), optional `"ai": {"binding": "AI"}`, and the deletion cron decision (`23 2 * * *` + `ACCOUNT_DELETION_ENABLED`).
- **I8 — Preview deployment (owner approval):** Time Travel bookmark, apply migrations to Preview D1 only, stage a version inheriting all bindings, compare, deploy, verify health and anonymous 401s, record evidence in `DEPLOYMENT_STATUS.md`.
- **I9 — Production (separate owner approval):** same procedure with its own checklist; payments stay off.

## Rules carried forward
No secrets in the repo; no payment activation; no self-approval of the owner's own application;
no fake roles in real D1; migrations are additive and tested on an isolated database first;
every owner write goes through an MFA session and is audited server-side.
