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

## Next
- 3.2b Subscribers & requests, student codes `PHC-XXXX-XXXX`, contact channel, analytics.
- 3.3 Admin panel.
