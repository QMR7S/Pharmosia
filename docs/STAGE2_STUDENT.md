# Stage 2 — Student app (branch `Cloud-Farmosia`)

Entry: `public/app/index.html` (no session → redirects to `auth.html#signup`). After a student creates an account or signs in, the app opens directly on Home.

## Navigation
- Desktop: collapsible sidebar (state remembered). Phone: floating bottom dock (Home, Explore, My courses, Notifications, Account) with a sliding highlight, plus a full side menu (top-left button, or swipe in from the right edge; swipe back to close).
- Side menu holds everything: profile, learning, account, settings, terms, help, language/theme switches, activation shortcut, sign out.
- Screens use plain hash routes: `#home #explore #course-<id> #doctor-<id> #my #saved #notifications #account #settings #terms #help`.

## Screens
- **Home**: greeting with default avatar, field/university/year, first-course activation (3 steps + code box) or Continue learning, recommendations for the student's field, today's live lessons (morning/midday/evening), browse by field, featured instructors.
- **Explore**: search (courses, subjects, instructors), field chips, inline drop-down filters for year, price and sort, clear filters, empty state.
- **Course**: cover header, instructor link, facts, outcomes, curriculum (units as drop-downs, free previews marked), how to subscribe (4 steps), requirements, instructor's terms, FAQ, reviews, more from the instructor; side panel with price, access period, what's included, instructor contact card and the activation-code box; enrolled state shows the code ticket and days remaining.
- **Instructor profile**: banner, verified badge, title/degree/university/experience/contact channel, stats, tabs: About · Courses · Reviews · Subscribe & terms (steps, price and access table, instructor terms, Pharmosia rules, contact card, code box).
- **My courses**: activation box, tabs Active / Expired / Saved with progress and days left.
- **Notifications**: all / unread, mark all read.
- **Account**: photo upload (cropped to 256 px, optional) or default avatar, name, phone (hidden from instructors), field, university (filtered by field), year, college, sticky save bar, linked accounts.
- **Settings**: language and theme (follow device or manual), notification and privacy switches, this device, help/terms links, data download, sign out, delete account (inline confirmation).
- **Terms & instructions** (9 sections) and **Help & FAQ** with a report form.

## Preview behaviour
Sample instructors and courses (`js/data.js`, placeholder contact handles). Any code in the format `PHC-XXXX-XXXX` activates a course; enrolments, saved items, photo and settings are stored in this browser only. Contact buttons explain that the live app will open the instructor's Telegram/WhatsApp chat with a ready message.

## For the live build
Replace `js/data.js` with API calls; activation must be redeemed server-side (code bound to course + student, single use, expiry from activation), photo upload goes to private storage, and notification/privacy settings persist per user.
