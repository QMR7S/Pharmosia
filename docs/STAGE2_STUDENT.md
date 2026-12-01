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

## Stage 2.1 updates
- Top bar shows only the official logo and name (plus menu on phones and back on detail screens); it compacts while scrolling. Page titles moved into the content.
- Bottom dock: Home · Explore · **AI assistant** (raised centre button) · My courses · Progress. Single-line labels, pill behind the active icon, hides while scrolling down. Course and instructor screens show a sticky action bar instead (price + subscribe / continue).
- Logo: transparent dark-mode version derived from the official artwork (`assets/logo-on-dark.png`) that cross-fades with the theme; install icons `assets/icon-192.png`, `icon-512.png` and `manifest.webmanifest`.
- **My progress** (`#progress`): weekly goal ring, 7-day study chart, streak, lessons done, quiz accuracy, per-course progress with the next lesson, strengths/weak spots by subject, achievements. Updated by marking lessons done on course pages and by answering questions.
- **Question bank** (`#qbank`, `#practice-<set>`): general, ministerial-style and clinical-case sets filtered by field; one question at a time with instant feedback and explanation, results saved to progress. Content in `js/learn.js` is sample material; ministerial-style sets are not official papers.
- **AI assistant** (`#assistant`): chat interface preview with suggested prompts (explain, summarise, quiz, revision plan). Real answers need a model API behind the Workers backend.
- Home: compact greeting with notifications, resume card, six shortcut tiles, weekly snapshot.
- Search history and live suggestions in Explore, pull-to-refresh, slide transitions between screens, text size setting, install-as-app card, Google preview now asks for the student's name.

## 2.2 — Assistant orb, player, question bank, analytics

- **Assistant orb** (`orb.css`): glass sphere character with eyes; states idle / listening / thinking / speaking / happy / surprised / alert; follows the pointer, blinks, reacts to taps. Used in the dock FAB, home tile, weekly report and chat.
- **Assistant page**: modes (explain, summarize, quiz, study plan), suggested prompts, voice input (SpeechRecognition `ar-IQ`), daily limit (20), disclaimer. Answers are **canned preview answers** until the real AI backend is connected.
- **Lesson player**: simulated playback (speed, ±10s, seek, fullscreen, moving watermark, resume, auto-complete at 90%), tabs: timestamped notes, Q&A, files, assistant shortcuts.
- **Subscription request tracker**: sent → awaiting payment → paid (receipt upload) → code issued. Instructor steps are **simulated** in preview.
- **Code redemption lockout** after 5 failed attempts (10 min). Devices list. Verified-instructor explainer.
- **Question bank**: exam mode (timer, question grid, flags, submit review), mistakes review with spaced repetition (1/3/7 days), saved questions, level filter, report an error, ask-assistant per question.
- **Progress**: readiness (60% accuracy + 40% completion), 20-week activity heatmap, exam countdowns, weekly report, achievements.
- **Settings**: numerals ١٢٣/123, text size, install app, quiet hours, push permission.
- **Notifications**: tap opens the target, swipe to mark read. Live-lesson reminders persist and export to calendar (ICS).
