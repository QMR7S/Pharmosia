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
