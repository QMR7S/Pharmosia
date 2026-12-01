# Stage 3 — Instructor side

## 3.1 — Join request, review tracker, annual activation

Files: `public/app/js/doctor.js`, `public/app/doctor.css`, role-extension hooks in `js/student.js`, hand-off in `js/auth.js`.

**Flow**
1. Instructor signs up → *Continue to join request* opens the app as an instructor (`role: 'doctor'`).
2. **Dashboard** (`#home`): journey (account → request → review → code → studio), draft completion, locked studio tools, live preview of the public profile, tips for faster approval.
3. **Join request** (`#join`), a 4-step wizard with an autosaved draft:
   - Profile: display name, academic title, field, university/affiliation, experience, subjects (up to 8), years taught, bio (80+ characters).
   - Documents: ID, degree, workplace proof (optional), teaching sample (image/PDF up to 10 MB, video up to 100 MB). Only thumbnails stay on the device; documents are never shown to students.
   - Contact: Telegram or WhatsApp (validated), ownership confirmation, first planned course, format, expected price range.
   - Review: summary, 5-point instructor pledge, full instructor agreement.
4. **Tracker**: sent → under review → (changes requested → re-upload → resubmit) → approved → active. Request number, history, a notification for every event, withdraw-and-edit.
5. **Annual code** `PHD-XXXX-XXXX-XXXX`: entered and validated by the instructor, unlocks the studio for 365 days. The licence card shows activation and expiry dates and days left; renewal opens 30 days before expiry.
6. **Studio** (`#studio`): locked until activation; afterwards shows the licence and the tools arriving in 3.2.

**Preview only**: review decisions are simulated with dashed “Preview:” buttons, the code is generated locally, documents are not uploaded. Settings has a *Preview mode* switch between the student and instructor views.

**Backend notes**: requests and documents → D1 plus a private R2 bucket with signed URLs, deleted 90 days after the decision; reviewer actions in the admin panel (3.3); codes generated server-side, single-use, bound to the account, 14-day activation window.

## 3.1 revision — simpler join, owner inbox, preview switcher

- **Join request is now three steps:** terms & instructions (read + one tick) → one form → sent.
  Form: name, governorate, university (filtered by field, “in your governorate” first, or *other*), field,
  course type, what you’ll teach, price (free/paid + optional amount), bio, optional Telegram/WhatsApp,
  teaching sample (YouTube link or video upload), optional attachment. Draft autosaves; a ring shows completion.
- Instructor sign-up now opens the app straight on `#join`.
- **Owner account** `SupportPharmosia@gmail.com` (`js/owner.js`): every new or resubmitted request arrives as a
  notification and in **Join requests** (tabs: new / changes / approved / declined). The owner opens a request
  (details, contact link, YouTube sample, attachment) and approves (issues `PHD-XXXX-XXXX-XXXX`, delivered to the
  instructor’s notifications), asks for changes, or declines — each with a note the instructor sees.
- Shared preview store `js/inbox.js` (`ph.inbox`, `ph.ilog`); notification read state is kept per role.
- **Preview switcher** in the top bar (and Settings): view as student, instructor or owner; each keeps its own data.
  The instructor dashboard also has *Preview as student*.
- Owner detection here is by e-mail on the client for the preview only — the real check must be server-side
  (verified Google account + role in D1), with e-mail notification to the owner address.

## 3.2a — Studio: courses, units & lessons, publishing

Files: `js/studio.js`, `studio.css`, catalogue injection in `js/inbox.js` (`injectStudio`), routes `#studio` and `#scourse-<id>`.

- **Studio overview** (active instructors): licence strip, counts (published, drafts, lessons, free previews), course cards with edit / preview-as-student.
- **Course editor** in three tabs, autosaved:
  - *Details*: title, field, year, course type, level, description, learning outcomes (up to 6), free/paid + price in IQD, access period (90/180/240/365 days), cover colour.
  - *Content*: units and lessons — inline-editable titles, reorder up/down, delete (units with lessons ask twice), free-preview toggle per lesson.
    Add lesson inline: video (YouTube link or upload), file, quiz or written note, with length/pages/questions.
  - *Publish*: readiness checklist (required vs recommended), publish / unpublish, preview as student, delete.
- **Published courses join the catalogue** for every role: Explore, recommendations, the instructor’s public page (`#doctor-dS`) and the course page with description, curriculum and free-preview lessons. New courses show “New” instead of a rating and no sample reviews.
- Preview limits: only file names are stored for uploads; lessons play in the simulated player.

## 3.2b — Subscribers, student codes, contact channel, analytics

Shared preview stores in `js/inbox.js`: `ph.subs` (requests), `ph.scodes` (student codes), `ph.slog` (events).

- **Studio navigation**: Courses · Subscribers · Codes · Contact · Analytics (tabs on desktop, 5-icon grid on phones), also in the side menu with a pending-requests badge.
- **Real request flow for studio courses** (student ↔ instructor):
  student sends a request → instructor accepts with payment instructions (or declines with a reason) → student pays outside the platform and uploads the receipt (or the instructor confirms payment from chat) → instructor checks the receipt and issues `PHC-XXXX-XXXX` → the student activates it from the course page. Every step notifies the other side.
- **Codes**: manual issuing (1/3/5/10) for students who paid in chat, with copy and a ready-made message; list with unused / activated / revoked; revoke and restore. Codes are single-use, tied to the course, and checked on activation (wrong course, used by another account, revoked). Revoking removes the student’s access.
- **Contact channel**: Telegram/WhatsApp with validation, reply time, contact hours, default payment instructions, subscription terms (up to 6) — all shown on the instructor’s public page and course pages, with a live preview.
- **Analytics**: active subscribers, waiting on you, codes issued, estimated revenue (from activated codes × price — the platform handles no money), subscription funnel, requests in the last 7 days, per-course table.
- Sample (non-studio) courses keep the earlier simulated flow.

## 3.3 — Admin panel (owner account)

- **Owner dashboard**: new join requests, active instructors, live courses, active subscriptions, open reports, licences ending within 30 days — each links to its page.
- **Instructors & licences** (`#instructors`): every approved instructor with licence dates and days left, courses, subscribers, contact. Actions: renew one year (extends from the current end date), temporary suspension with a reason, restore. Suspension locks the studio and hides the instructor’s courses from the catalogue; current subscriptions continue. The instructor is notified of every action.
- **Course moderation** (`#moderation`): live studio courses with subscribers and open-report count; preview as student; hide with a reason / show again. A hidden course shows “Hidden by the team” with the reason in the studio and can’t be republished until restored.
- **Reports** (`#reports`): students report a course from its page (6 reasons + optional details; the instructor never sees who). The owner is notified, can open the course, hide it straight from the report, or resolve with a note.
- Shared stores: `ph.reports`; admin actions are logged in `ph.ilog` (suspended, restored, renewed, chidden, cshown, report); the licence end date lives on the join record (`exp`).

## Next
- Stage 4: backend (Workers + D1 + R2), real Google sign-in, server-side roles and codes, uploads, e-mail to the owner.
