# Stage 1 — Sign-in & registration (branch `Cloud-Farmosia`)

Open locally: `python3 -m http.server 8080 --directory public` → http://localhost:8080/app/auth.html (`#signup` opens the sign-up tab).

Only new files were added under `public/app/` and this doc. Nothing on `main` or in the public landing page was changed.

## What the screen does
- **Sign in**: Google first (recommended), then email or Iraqi phone (+964) with password, remember device, forgot password, Telegram (placeholder until the official bot exists).
- **Sign up in 4 steps** with a progress bar:
  1. Account — Google one-tap, or name + email/phone + password (strength meter, confirmation).
  2. Account type — Student or Doctor/Instructor (instructors are told about review + annual activation code).
  3. Study & university — field picker; the university list is filtered to universities covering that field, searchable, grouped public/private, keyboard accessible. "Add my university" sends a request (shown as *pending review*) and lets the user continue. Students pick their year; instructors pick an academic title. College is optional.
  4. Agreement — Terms and Privacy required (plus Instructor agreement for doctors), each readable in a dialog with a short summary; optional news opt-in.
- Success screens: student next steps; instructor path (join request → review → annual code → open courses).
- Arabic/English, RTL/LTR, light/dark, mobile first. Works under the existing CSP (no inline scripts or styles; fonts and logos are self-hosted).

## Stage 1.1 updates (owner feedback)
- Every list and menu is one inline drop-down component (university, year, academic title, governorate, password reset, terms/privacy reading). Nothing floats; no modal dialogs; notices appear inline at the top of the card.
- Profile photo is not part of sign-up: Google photo if available, otherwise `assets/avatar-default.svg`; changeable later in account settings.
- Language and theme follow the device (browser language, `prefers-color-scheme`) and show an "Auto" badge until the user taps to switch; the choice is remembered.
- Page layout is fixed right-to-left in both languages (`.fixed` containers); only the text inside follows the language.
- Touch: ripple and press states, light haptics on Android (`navigator.vibrate`), swipe the card to move between steps, tappable step indicator to go back, Enter/arrow keys in lists, error shake with focus on the first problem, unsent sign-up progress kept for the session (passwords never stored).

## Stage 1.2 updates (motion, touch, appearance)
- Screen updates morph the existing page instead of redrawing it, so every change animates: drop-downs open and close by height, chevrons rotate, selectors slide.
- Sliding selector pill for Sign in / Create account, Email / Phone, Public / Private, language (ع / EN) and theme (light / dark).
- Theme change reveals in a circle from the switch; language change cross-fades (View Transitions, with a plain fallback).
- Swipe: the card follows the finger with resistance on the first step, then advances or springs back; quick flicks count.
- Press feedback: spring scale, ripple drawn in an overlay (never alters the tapped element), shine on primary buttons, light haptics on Android.
- Look: aurora background with a dot grid, teal planet glow in dark mode, luminous glass edge on the card, fields and labels light up on focus.

## Preview mode
`API.ready = false` in `public/app/js/auth.js`. In this mode nothing is sent anywhere and Google is simulated. To go live, implement these server endpoints (Workers + D1), then set `API.ready = true`:

| Endpoint | Purpose |
|---|---|
| `GET /api/auth/google/start?intent=login\|signup` | Redirect to Google OIDC with state, nonce and PKCE; callback validates issuer, audience, expiry and nonce, creates a session cookie (HttpOnly, Secure, SameSite) |
| `POST /api/auth/login` | Email/phone + password, rate-limited |
| `POST /api/auth/signup` | Creates user, identity, role request and profile; role `instructor` is never granted from the client — it only creates a pending instructor profile |
| `POST /api/auth/password-reset` | Always returns the same response (no account enumeration) |
| `POST /api/universities/requests` | Stores a university request for admin review |

This follows the release gates in `docs/CORE_V02.md`.

## University list
`public/app/js/universities.js` is a seed list of 37 Iraqi universities tagged by broad coverage (health, engineering, sciences, humanities). Coverage and names must be verified by the review team before launch; later this should move to the `disciplines`/universities tables in D1.
