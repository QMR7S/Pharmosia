# Stage 4 — Connecting the new interface to the real backend

## Decision
The Cloudflare account already runs a hardened backend: Worker `pharmosia-auth-preview` (V0.6.14, source on
`work/auth-v03`, draft PR #1) with D1 `pharmosia-auth-test`, Google OAuth, an MFA-protected owner
(`supportpharmosia@gmail.com`), instructor applications with revisions, instructor licences, account-bound
access codes and audit trails. The owner chose to **connect the new interface to this backend** instead of
building a second one.

`work/auth-v03` was merged into `Cloud-Farmosia` (no conflicts). `main` and `work/auth-v03` are unchanged.
The new interface lives at `/app/` next to the existing pages (`/account/`, `/learn/`, `/studio/`, `/control/`),
which keep working as before.

## 4.1 — Sign-in and session (this build)
- `public/app/js/api.js`: detects the backend through `GET /api/health`. On the Worker origin the app runs
  in **live mode**; anywhere else (artifact preview, local file) it stays in preview mode with sample data.
- Live sign-in is Google-only (`POST /api/auth/google/start`), matching the closed preview: only approved
  Google accounts can sign in. Email/password forms are hidden in live mode. Callback errors are shown in
  Arabic/English on `/app/auth.html`.
- The session is the existing HttpOnly `__Host-pharmosia_session` cookie; nothing is stored in JavaScript.
  `GET /api/me` decides the account and roles: owner/admin → owner view, instructor → instructor view,
  otherwise student. The view switcher only offers roles the account really has; the server still enforces
  every permission. Logout calls `POST /api/auth/logout`.
- Study details the server does not keep yet (field, university, year, photo) stay in this browser per user id.

### Backend change (small, tested)
- `start` accepts `X-Pharmosia-Next: app` and sets a short-lived `__Host-pharmosia_next=app` cookie
  (fixed value only). The callback then lands on `/app/index.html#home` (errors on `/app/auth.html?error=…`)
  instead of `/account/`. Without the header nothing changes.
- `logout` with `X-Pharmosia-Next: app` answers JSON `{ok:true}` instead of a redirect.
- `scripts/sync-control-preview-assets.mjs` skips `public/app/` (fonts and images are binary; `/app/` is
  served by the native `ASSETS` binding only).
- Tests: `tests/app-landing.test.mjs` (4 tests). Full suite: 73 passed, 0 failed.

### What is still sample data in live mode
Courses, the question bank, subscription requests, studio courses, student codes and the owner panels still
use the preview data in the browser. They are connected in the next parts:
- **4.2** Learn: catalogue, course pages, library, progress, favourites, code redemption (`/api/learn/*`, `/api/codes/redeem`).
- **4.3** Studio: instructor application and revisions, licence activation, academy/courses/sections/lessons,
  course codes (`/api/studio/*`, `/api/codes/*`).
- **4.4** Control: owner MFA step-up, applications, licences, course review, catalogue, audit (`/api/admin-mfa/*`, `/api/control/*`).

## 4.2 — Learning on the real backend (this build)
`public/app/js/live.js`, wired into `student.js` only when live mode is on.
- **Catalogue**: `GET /api/learn/catalog`, `/disciplines`, `/library`, `/favorites` replace the sample catalogue
  completely (no mixing). Only courses the server considers visible appear (published, reviewed, licensed
  instructor). Server disciplines map to the app's fields (pharmacy → Pharmacy, computing → Computer science…).
  Sample live sessions, reviews and notifications are hidden in live mode.
- **Course page**: `GET /api/learn/course?id=` loads sections and lessons on demand; students without access see
  only preview lessons (the server enforces it). Hero shows field · academy instead of a year.
- **Access by code**: buy panel explains the real flow — contact the instructor, send your **account ID** (copy
  button), paste the account-bound code. `POST /api/codes/redeem` with the 43-character code; errors are
  translated (unavailable / already have access / paused / too many attempts / session ended). On success the
  library reloads and the course opens in *My courses*. An instructor licence code also works here.
- **Favourites**: `POST/DELETE /api/learn/favorite` (optimistic, rolled back on failure).
- **Progress**: “Mark as done” sends `POST /api/learn/progress` per lesson; enrolled courses preload their lessons so
  progress, “continue where you left off” and the home screen are accurate.
- Lesson playback stays a placeholder with a clear note: media delivery depends on the backend's Stream work,
  which is still disabled.
- Not yet connected (still local): question bank, AI assistant, study analytics, notes and Q&A. More than 30
  catalogue courses need paging (the API supports it; not needed for the current catalogue).
- Tests: `t14` browser flow against a mocked API (catalogue, course, favourite, bad/unavailable/valid code,
  library reload, lesson progress) on desktop and phone; all earlier preview flows re-run without errors.

## 4.3 — Instructor studio on the real backend (this build)
`public/app/js/live-studio.js`, wired into `doctor.js` only in live mode (loaded before the app starts for the
instructor view). Any signed-in account can open the instructor view to apply; the server decides the rest.
- **Join application**: terms → one form → `POST /api/studio/application` (specialization, institution, bio).
  The form's extra details (display name, what you'll teach, price, contact, YouTube sample) are written into
  the bio text the owner reviews. File/video uploads are hidden in live mode (no upload endpoint yet).
- **Status from the server** (`GET /api/studio/application`): in review · changes requested (owner's public
  message, edit and resend via `/application/respond` with the expected revision) · rejected (support e-mail) ·
  approved awaiting licence · licensed · suspended/expired.
- **Licence**: approved instructors see the pending licence code details from `GET /api/codes/status` and paste
  the 43-character code the owner sends; `POST /api/codes/redeem` opens the studio. Licence dates come from the server.
- **Studio**: create the academy, create a draft course (field, title, description, price), edit details while
  draft, add units and lessons (kind, free preview), confirm content rights and submit for review
  (`/api/studio/academy|course|course/update|section|lesson|course/submit`). Status banners for review /
  published / rejected. The server has no reorder/delete/upload yet — the screen says so.
- **Student codes**: for published courses only — paste the student's account ID, choose **a set duration**
  (1–`max_duration_days` days), **annual** (365) or **unlimited** (`duration_days: null`, only when the owner's
  policy enables `course_lifetime`; otherwise the option is shown locked with a note), add a note, `POST /api/codes/issue`; the code is shown once to copy.
  List with filters and cancel unused codes (`/api/codes/list|cancel`). Limits shown from the policy.
- Preview-only studio tools (subscription requests, contact channel, analytics) are hidden in live mode.
- Tests: `t15` against a mocked API — application, change request and revision, wrong/valid licence code,
  academy → course → details → unit → lesson → rights → review, code issue and cancel — desktop and phone.

## 4.4 — Owner Control on the real server
`js/live-owner.js` (`PH_LOWNER`) replaces the preview owner screens when the session is live and the account
holds `owner`/`admin`. Nothing is approved without the server's checks.
- **MFA gate**: `GET /api/admin-mfa/status`, then `GET /api/control/access`. Without a valid step-up every admin
  page shows the 6-digit TOTP form → `POST /api/admin-mfa/stepup {code}` (10-minute admin session, shown as a
  chip with a refresh). Any `mfa_required` answer returns to the gate. If the owner has no TOTP yet the screen
  links to the existing `/control/mfa.html` setup (bootstrap/recovery stay there).
- **Dashboard**: `/api/control/overview` counts (pending requests, approved instructors, courses in review,
  published, users, active enrolments). Payments stay off.
- **Join requests**: `/api/control/applications` in tabs (new · changes · approved · declined). Decisions go to
  `POST /api/control/decision` with `expected_revision` and the applicant message: approve, request_info,
  reject, allow_reapply. The owner's own application is shown locked (no self-approval; the server also denies it).
- **Instructor activation code = annual**: after approval the screen issues
  `POST /api/control/codes/issue {recipient_id, duration_days: 365, reason}` — bound to the instructor's account,
  shown once to copy. The same button renews a licence (another annual code). Licence state from
  `/api/control/codes/licenses`.
- **Instructors**: suspend / reactivate with a reason (decision `target_type: instructor`).
- **Course review**: `/api/control/courses` + `/api/control/course-review?id=` (outline, price, rights
  declaration). Return or reject with `expected_submission_id`; archive published courses. Publishing is not
  routed on the server yet (`publication_allowed: false`) — the screen says so.
- **Decision log**: `/api/control/audit`.
- Tests: `t16` (mocked API, desktop + phone): gate, wrong/right TOTP, approve → annual code (365), own request
  locked, suspend, course return with the review reference, audit, session expiry → gate, and student-code
  durations `[45, 365, null]` with unlimited locked while the policy is off. Repo suite: 73 pass.

## 4.5 — Platform settings (owner, real server)
- **Lazy loading**: Control is limited to 12 requests per minute per address, so each owner page loads only its
  own lists, and a decision reloads only the lists it touched.
- **Code policy** (`GET/POST /api/control/codes/policy`): allow student codes, allow the **unlimited** option
  (`course_lifetime`), longest set duration (1–3650), redeem window (1–30), unused and daily caps per instructor,
  allow instructor codes. The instructor code term is fixed to annual (`instructor_lifetime: false` is always
  sent). Uses the expected versions; renewal-invalidation is acknowledged only when the allow-flags change.
- **Disciplines** (`/api/control/disciplines`, `POST /api/control/catalog/decision`): add a field (Arabic +
  English name, slug generated from the English name) and rename. No delete (courses depend on fields).
- **Users & academies** (`/api/control/users|academies`, `POST /api/control/manage`): suspend / restore a user,
  end all sessions; activate / suspend / back to draft / archive an academy. The owner's own account and other
  owners show no actions.
- **Service status** card on the dashboard (`/api/control/service-status`).
- Tests: `t17` (mocked API, desktop + phone): policy save (unlimited on, 730 days), add + rename a field,
  suspend a user, activate an academy, own account locked. `t16` re-run: all pass.

## 4.6 — Live notifications and honest demo labels
- `js/live-notes.js` (`PH_LNOTES`): the server has no notification feed, so live notifications are derived from
  real state already loaded — student: active access per enrolled course, finished courses, up to 3 courses in
  the student's field; instructor: application state (with the owner's message), licence ending within 30 days,
  course review / published / declined; owner: new and resubmitted join requests, requests waiting on the
  instructor, courses in review, instructor licences ending within 30 days (needs the MFA step-up).
- Each notification has a stable id; read state is stored per account by id (`ph.nread.<user>`), so it survives
  reloads and reordering.
- The question bank, practice/exams and the AI assistant have no server API yet: in live mode they show a clear
  “demo — not connected yet” note.
- Tests: `t14` (student notes + read state after reload), `t16` (owner and instructor notes); `t10–t17` re-run.

## Deploying (done by the owner — this session cannot deploy)
1. Review first: `npx wrangler deploy -c wrangler.auth-preview.jsonc --dry-run` from the `Cloud-Farmosia` branch.
   The config uploads `public/` as native assets (this also fixes the “native ASSETS absent” note) and keeps
   dashboard-only variables (`keep_vars: true`). Variables listed in the file override the dashboard — compare
   them with the current preview settings before deploying. Secrets are not touched.
2. Deploy to the **preview** Worker only: `npx wrangler deploy -c wrangler.auth-preview.jsonc`.
   No new D1 migration is needed for 4.1. Production stays unchanged.
3. Open `https://pharmosia-auth-preview.mahmoudqmr7s.workers.dev/app/auth.html` and sign in with an approved
   Google account. The Google OAuth redirect URI is unchanged (`/api/auth/google/callback`).
4. Roll back if needed with `npx wrangler rollback` to the previous preview version.
