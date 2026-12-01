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

## Next
- 3.2 Studio: courses & lessons, subscribers & requests, student codes `PHC-XXXX-XXXX`, contact channel, analytics, announcements.
- 3.3 Admin review panel.
